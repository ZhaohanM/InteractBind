// Cartoon mesh from deposited peptide planes. No viewer library or network requests.
function molecule(canvas, data) {
  const add=(a,b)=>a.map((x,i)=>x+b[i]), scale=(a,k)=>a.map(x=>x*k);
  const sub=(a,b)=>add(a,scale(b,-1)), mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), unit=a=>scale(a,1/(Math.hypot(...a)||1));
  const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
  const smooth=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a))); return x*x*(3-2*x)};
  const TAU=2*Math.PI;
  function spline(arr,t) {
    const i=Math.floor(t), u=t-i, p=n=>arr[Math.max(0,Math.min(i+n,arr.length-1))];
    const a=p(-1),b=p(0),c=p(1),d=p(2);
    return b.map((v,j)=>v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))));
  }
  const ca=data.trace.map(p=>p.slice(0,3)), axes=[], path=[];
  const section=t=>data.ss.find(([a,b])=>t+2>=a-.5 && t+2<=b+.5);
  for(let i=0;i<ca.length;i++){
    const p=ca[i], a=ca[i-1]||p, b=ca[i+1]||p, kind=section(i)?.[2];
    const axis=kind==='H'?unit(cross(sub(p,a),sub(b,p))):unit(sub(data.trace[i].slice(3),p));
    axes.push(i && dot(axis,axes[i-1])<0?scale(axis,-1):axis);
    path.push(mix(p,mix(a,b,.5),kind==='E'?.64:kind==='H'?.09:.33));
  }
  function averaged(arr){return arr.map((x,i)=>mix(x,mix(arr[i-1]||x,arr[i+1]||x,.5),.53))}
  const widthAxes=averaged(averaged(axes));
  const verts=[], indices=[];
  function strip(rings,sides,point){
    const start=verts.length/9;
    for(let i=0;i<rings;i++){
      for(let j=0;j<sides;j++){
        const [p,n,c]=point(i,TAU*j/sides);
        verts.push(...p,...n,...c);
        if(i){
          const a=start+(i-1)*sides+j, b=start+(i-1)*sides+(j+1)%sides;
          indices.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
  }
  const steps=9, frames=[];
  for(let i=0;i<=(ca.length-1)*steps;i++){
    const t=i/steps,p=spline(path,t), dir=unit(sub(spline(path,t+.04),spline(path,t-.04)));
    const y=unit(cross(dir,spline(widthAxes,t))), x=unit(cross(y,dir)), sec=section(t);
    let w=.47,h=.47;
    if(sec){
      const [a,b,k]=sec, left=t+2-a+.5, right=b+.5-t-2;
      const f=smooth(0,.68,left)*smooth(0,k==='E'?.08:.7,right);
      const arrow=k==='E'?smooth(1.32,1.15,right)*.87:0;
      const wide=k==='E'?(1.54+arrow)*smooth(-.25,1.18,right):1.7;
      w+=(wide-w)*f; h-=(k==='E'?.20:.165)*f;
    }
    const c=mix([.04,.60,.55],[.45,.85,.73],.5+.46*Math.cos(t*.104+.3));
    frames.push({p,x,y,w,h,c});
  }
  strip(frames.length,16,(i,a)=>{
    const {p,x,y,w,h,c}=frames[i], u=Math.cos(a), v=Math.sin(a);
    return [add(p,add(scale(x,w*u),scale(y,h*v))),unit(add(scale(x,u/w),scale(y,v/h))),c];
  });
  const boundary=indices.length;
  const colours={C:[1,.51,.072],N:[.16,.38,.87],O:[1,.20,.10]};
  for(const [a,b] of data.bonds){
    const pa=data.ligand[a],pb=data.ligand[b],dir=unit(sub(pb,pa));
    const x=unit(cross(dir,Math.abs(dir[0])<.8?[1,0,0]:[0,0,1])), y=cross(dir,x);
    strip(2,12,(i,t)=>{
      const n=add(scale(x,Math.cos(t)),scale(y,Math.sin(t)));
      return [add(i?pb:pa,scale(n,.21)),n,[1,.625,.093]];
    });
  }
  data.ligand.forEach((p,i)=>{
    const atom=data.atoms[i][0], radius=atom==='C'?.45:.55;
    strip(13,16,(j,a)=>{
      const t=Math.PI*j/12, n=[Math.sin(t)*Math.cos(a),Math.sin(t)*Math.sin(a),Math.cos(t)];
      return [add(p,scale(n,radius)),n,colours[atom]];
    });
  });
  const centre=data.ligand.reduce((s,p)=>add(s,scale(p,1/data.ligand.length)),[0,0,0]);
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  let paint;
  if(gl){
    const program=gl.createProgram();
    function shader(type,src){
      const sh=gl.createShader(type); gl.shaderSource(sh,src); gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec3 pos,normal,base;
      uniform mat3 rot;
      uniform vec2 size;
      uniform vec3 focus;
      uniform mediump float ligand;
      varying mediump vec3 N,C;
      varying mediump float depth;
      void main(){
        vec3 p=rot*((pos-focus)*(1.+ligand*.34)+focus);
        N=rot*normal;
        depth=p.z;
        C=base;
        gl_Position=vec4(p.xy*size,-p.z*.026,1.);
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying mediump vec3 N,C;
      varying mediump float depth;
      uniform mediump float ligand;
      void main(){
        vec3 n=normalize(N);
        vec3 l=normalize(vec3(-.36,.74,.61));
        float key=max(0.,dot(n,l));
        float fill=max(0.,dot(n,normalize(vec3(.68,.18,.35))));
        float gloss=pow(max(0.,dot(n,normalize(l+vec3(0,0,1)))),mix(22.,40.,ligand));
        float rim=pow(1.-abs(n.z),3.);
        float occlusion=clamp(.89+depth*.014,.52,1.08);
        vec3 color=C*(.47+key*.68+fill*.12)*mix(occlusion,1.,ligand);
        color+=vec3(.93,1.,.99)*(.13*key*key+gloss*mix(.22,.52,ligand)+.12*rim);
        color=mix(color,vec3(.88,.99,.98),smoothstep(3.,24.,-depth)*.38*(1.-ligand));
        gl_FragColor=vec4(color,1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    for(const [i,name] of ['pos','normal','base'].entries()){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    const uniform=s=>gl.getUniformLocation(program,s);
    const rot=uniform('rot'), size=uniform('size'), lig=uniform('ligand');
    gl.uniform3fv(uniform('focus'),centre);
    paint=(m,k)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(rot,false,m);
      gl.uniform2f(size,k*2/canvas.width,k*2/canvas.height);
      gl.uniform1f(lig,0); gl.drawElements(gl.TRIANGLES,boundary,gl.UNSIGNED_SHORT,0);
      // Reveal the buried ligand in an overlay, as in an X-ray view.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(lig,1); gl.drawElements(gl.TRIANGLES,indices.length-boundary,gl.UNSIGNED_SHORT,boundary*2);
    };
  } else {
    // Software fallback for browsers without hardware acceleration.
    const ctx=canvas.getContext('2d');
    paint=(m,k,project)=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const quads=[];
      for(let i=1;i<frames.length;i++){
        const points=[];
        for(const f of [frames[i-1],frames[i]])for(const s of [1,-1]){
          points.push(project(add(f.p,scale(f.x,f.w*s))));
        }
        quads.push({points,depth:project(frames[i].p)[2],i});
      }
      ctx.lineCap='round';ctx.lineJoin='round';
      for(const {points,depth,i} of quads.sort((a,b)=>a.depth-b.depth)){
        const level=48+depth*.7+Math.sin(i*.17)*4;
        ctx.fillStyle=ctx.strokeStyle='hsl(169,52%,'+level+'%)';
        ctx.lineWidth=k*.32;ctx.beginPath();
        for(const j of [0,1,3,2])ctx.lineTo(points[j][0],points[j][1]);
        ctx.closePath();ctx.fill();ctx.stroke();
      }
      const atoms=data.ligand.map(p=>project(mix(centre,p,1.34)));
      for(const [i,j] of data.bonds){
        ctx.beginPath();ctx.moveTo(...atoms[i].slice(0,2));ctx.lineTo(...atoms[j].slice(0,2));
        ctx.strokeStyle='#ed9120';ctx.lineWidth=.42*k;ctx.stroke();
      }
      atoms.forEach(([x,y],i)=>{
        ctx.beginPath(); ctx.arc(x,y,.51*k,0,TAU);
        ctx.fillStyle='rgb('+colours[data.atoms[i][0]].map(c=>Math.round(c*255)).join(',')+')';ctx.fill();
      });
    };
  }
  return function render(yaw,pitch,zoom=1){
    const x=Math.cos(pitch),s=Math.sin(pitch),y=Math.cos(yaw),t=Math.sin(yaw);
    const m=[y,s*t,-x*t,0,x,s,t,-s*y,x*y];
    const k=Math.min(canvas.width,canvas.height)/46*zoom;
    const project=([a,b,c])=>[canvas.width/2+k*(m[0]*a+m[3]*b+m[6]*c),
      canvas.height/2-k*(m[1]*a+m[4]*b+m[7]*c),m[2]*a+m[5]*b+m[8]*c];
    paint(m,k,project);
    const point=p=>project(p).slice(0,2).map(v=>v/canvas.width);
    return {centre:point(centre),atom:i=>point(mix(centre,data.ligand[i-1],1.34)),res:i=>point(ca[i-2])};
  };
}
