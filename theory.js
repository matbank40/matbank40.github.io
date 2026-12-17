/* matbank: анимации-«сценки» для страниц теории.
   <figure class="sc"> … элементы с data-s="2" появляются на шаге 2, data-h="3" подсвечиваются с шага 3,
   data-x="4" исчезают на шаге 4. Подписи — <p data-s="n"> внутри .sc-cap: видна только подпись текущего шага.
   Сценка сама проигрывается, когда попадает на экран; внизу — точки шагов и «Ещё раз». */
(function () {
  "use strict";

  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  var scene = function (fig) {
    var all = fig.querySelectorAll("[data-s],[data-h],[data-x]"), max = 1;
    all.forEach(function (e) { ["s", "h", "x"].forEach(function (k) { if (e.dataset[k]) max = Math.max(max, +e.dataset[k]); }); });
    var caps = fig.querySelectorAll(".sc-cap [data-s]"), step = 0, timer = null, manual = !!(reduced && reduced.matches), seen = false;
    var nav = document.createElement("div"); nav.className = "sc-nav";
    var dots = "";
    for (var i = 1; i <= max; i++) dots += '<button type="button" data-go="' + i + '" aria-label="Шаг ' + i + '"></button>';
    nav.innerHTML = '<div class="sc-dots">' + dots + '</div><button type="button" class="sc-again" data-go="play">Пауза</button>';
    fig.appendChild(nav);
    var play = nav.querySelector(".sc-again"), steps = nav.querySelectorAll(".sc-dots button");
    function label() {
      play.textContent = step === max ? "Ещё раз" : manual ? "Продолжить" : "Пауза";
    }
    var show = function (n) {
      step = n;
      all.forEach(function (e) {
        var d = e.dataset;
        if (d.s) e.classList.toggle("on", n >= +d.s);
        if (d.h) e.classList.toggle("hl", n >= +d.h);
        if (d.x) e.classList.toggle("gone", n >= +d.x);
      });
      caps.forEach(function (c) { c.classList.toggle("cur", +c.dataset.s === n); });
      steps.forEach(function (b) {
        b.classList.toggle("on", +b.dataset.go <= n);
        if (+b.dataset.go === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
      label();
    };
    var stop = function () { clearTimeout(timer); timer = null; };
    function schedule() {
      stop();
      if (step >= max || manual || !seen || document.hidden || !fig.isConnected) return;
      timer = setTimeout(function () {
        if (document.hidden || !fig.isConnected) return;
        show(step + 1);
        schedule();
      }, +fig.dataset.ms || 2600);
    }
    nav.addEventListener("click", function (e) {
      var b = e.target.closest("[data-go]"); if (!b) return;
      if (b === play) {
        if (step === max) { manual = false; show(1); }
        else { manual = !manual; label(); }
      } else {
        manual = true;
        show(+b.dataset.go);
      }
      schedule();
    });
    // Первый шаг виден сразу, в том числе в коротком окне и без автопрокрутки.
    show(1);
    document.addEventListener("visibilitychange", schedule);
    if (reduced && reduced.addEventListener) reduced.addEventListener("change", function () {
      if (reduced.matches) { manual = true; label(); stop(); }
    });
    if (!("IntersectionObserver" in window)) { seen = true; schedule(); return; }
    var observer = new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      if (!fig.isConnected) {
        stop(); observer.disconnect(); document.removeEventListener("visibilitychange", schedule); return;
      }
      var visible = en.isIntersecting && (en.intersectionRatio >= 0.8 ||
        en.intersectionRect.height >= (window.innerHeight || 800) * 0.75);
      if (visible !== seen) { seen = visible; schedule(); }
    }, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .75, .8, .9, 1] });
    observer.observe(fig);
  };

  var init = function (root) { root.querySelectorAll("figure.sc").forEach(function (f) { if (!f.dataset.on) { f.dataset.on = 1; scene(f); } }); };
  init(document);
  function mountShort(container){
    const root=container.querySelector(".mb-short");if(!root)return;
    const words=JSON.parse(root.dataset.words);root.removeAttribute("data-words");
function mbGraphs(root){
 const blue='var(--plus)',red='var(--mb-negative, #de3348)',ink='var(--ink)',muted='var(--mute)',paper='var(--card)',lineColor='var(--line)';
 const num=v=>String(Math.round(v*1000)/1000).replace('-', '−').replace('.',','), signed=v=>v<0?'('+num(v)+')':num(v),xy=(x,y)=>'('+num(x)+'; '+num(y)+')';
 const minus=(x,y)=>num(x)+' − '+signed(y)+' = '+num(x-y);
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 const svg=(h,body,label)=>'<svg viewBox="0 0 360 '+h+'" xmlns="http://www.w3.org/2000/svg" aria-label="'+label+'" role="group">'+body+'</svg>';
 function line(x,y,a,b,c=ink,w=1.6,d=''){return '<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" '+(d?'stroke-dasharray="'+d+'"':'')+'/>'}
 function dot(x,y,c,r=5){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+paper+'" stroke-width="1.8"/>'}
 function txt(x,y,s,c=ink,sz=13,align='middle',bold=600){return '<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+align+'" font-size="'+sz+'" font-weight="'+bold+'" stroke="'+paper+'" stroke-width="3" stroke-linejoin="round" paint-order="stroke">'+s+'</text>'}
 function arrow(x,y,a,b,c=ink,w=2.8){
   if(x===a&&y===b)return '';
   const t=Math.atan2(b-y,a-x),l=Math.min(11,Math.hypot(b-y,a-x)*.35);
   return line(x,y,a,b,c,w)+[t-.48,t+.48].map(q=>line(a,b,a-Math.cos(q)*l,b-Math.sin(q)*l,c,w)).join('')
 }
 function path(f,xs,xe,X,Y,c=ink,w=2.6){let d='';for(let i=0;i<=96;i++){const x=xs+(xe-xs)*i/96;d+=(i?'L':'M')+X(x).toFixed(2)+' '+Y(f(x)).toFixed(2)}return '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>'}
 function row(labels,at=0){return '<div class="mb-row">'+labels.map((s,i)=>'<button type="button" aria-pressed="'+(i===at)+'">'+s+'</button>').join('')+'</div>'}
 function set(el,i){el.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i))}
 function click(el,fn){el.querySelectorAll('button').forEach((b,j)=>b.addEventListener('click',()=>{set(el,j);fn(j)}))}
 const header=(name,desc)=>'<header><strong>'+name+'</strong></header>'+(desc?'<div class="mb-note">'+desc+'</div>':'');
 const plot='<div class="mb-plot"></div>',out='<div class="mb-out" aria-live="polite"></div>';
 const val=(lab,x)=>lab.querySelector(x);
 function grid(x1,x2,y1,y2,k){
   const X=x=>180+(x-(x1+x2)/2)*k,Y=y=>26+(y2-y)*k,h=Y(y1)+30;
   let d='';
   for(let x=x1;x<=x2;x++)d+=line(X(x),Y(y1),X(x),Y(y2),lineColor,1);
   for(let y=y1;y<=y2;y++)d+=line(X(x1),Y(y),X(x2),Y(y),lineColor,1);
   d+=arrow(X(x1)-8,Y(0),X(x2)+12,Y(0),ink,1.4)+arrow(X(0),Y(y1)+5,X(0),Y(y2)-12,ink,1.4);
   d+=txt(X(x2)+12,Y(0)-9,'x')+txt(X(0)+13,Y(y2)-10,'y');
   for(let x=x1;x<=x2;x++)d+=txt(X(x)-(x===0?9:0),Y(0)+16,num(x),muted,11.5);
   for(let y=y1;y<=y2;y++)if(y)d+=txt(X(0)-7,Y(y)+4,num(y),muted,11.5,'end');
   return {d,X,Y,h}
 }
 function vectors(lab){
   lab.innerHTML=header(words[0],words[1])+row([words[2],words[3],words[4],words[5]])+plot+'<div class="mb-calcs"></div>'+out;
   const box=val(lab,'.mb-plot'),controls=val(lab,'.mb-row'),{X,Y,d,h}=grid(-2,7,-2,6,33);
   let A=[2,5],B=[6,2],drag=null;
   box.innerHTML=svg(h,d+'<g class="mb-route"></g>'+['A','B'].map((t,j)=>words[6]+t+'" data-handle="'+j+'" tabindex="0" r="15" fill="transparent" stroke="none"/>').join(''),words[7]);
   const graph=val(box,'svg');
   function draw(){
     const [a,b]=A,[c,e]=B,x=X(a),y=Y(b),u=X(c),v=Y(e),p=c-a,q=e-b,z=p*p+q*q,r=Math.sqrt(z);
     let s=p&&q?'<polygon points="'+x+','+y+' '+u+','+y+' '+u+','+v+'" fill="'+blue+'" opacity=".06"/>':'';
     if(p&&q){
       s+=line(x,y,u,y,blue,2,'5 4')+line(u,y,u,v,red,2,'5 4');
       s+=txt((x+u)/2,y+(q>0?19:-9),(p>0?'+':'')+num(p),blue,14);
       s+=txt(u+(p>0?14:-14),(v+y)/2+5,(q>0?'+':'')+num(q),red,14)
     }
     s+=arrow(x,y,u,v,ink,3.2)+dot(x,y,blue,6.4)+dot(u,v,red,5.4);
     s+=z?txt(x,y+(q>0?19:-10),'A',blue,14)+txt(u,v+(q>0?-10:20),'B',red,14):txt(x,y-11,'A = B',ink,14);
     val(graph,'.mb-route').innerHTML=s;
     graph.querySelectorAll('[data-handle]').forEach((g,i)=>{g.setAttribute('cx',i?u:x);g.setAttribute('cy',i?v:y);g.setAttribute('aria-label',(i?'B':'A')+' '+(i?xy(c,e):xy(a,b)))});
     val(lab,'.mb-calcs').innerHTML=words[8]+minus(c,a)+words[9]+minus(e,b)+'</b></span>';
     val(lab,'.mb-out').innerHTML='<strong>A'+xy(a,b)+' → B'+xy(c,e)+words[10]+xy(p,q)+'</b>. '+(!z?words[11]:(p?words[12]+Math.abs(p)+(p>0?words[13]:words[14]):words[15])+(q?words[16]+Math.abs(q)+(q>0?words[17]:words[18]):words[19]))+words[20]+signed(p)+'² + '+signed(q)+'²) = √'+z+(Number.isInteger(r)?' = '+r:' ≈ '+num(r))+'.</p>';
   }
   function move(i,x,y){
     const n=[clamp(Math.round(x),-2,7),clamp(Math.round(y),-2,6)];
     if(i)B=n;else A=n;
     set(controls,-1);draw();
   }
   graph.querySelectorAll('[data-handle]').forEach((g,i)=>{
     g.addEventListener('pointerdown',e=>{drag={i,id:e.pointerId};g.setPointerCapture(e.pointerId)});
     g.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(graph.getScreenCTM().inverse());move(i,(pt.x-X(0))/33,(Y(0)-pt.y)/33)});
     g.addEventListener('lostpointercapture',()=>drag=null);
     g.addEventListener('keydown',e=>{const step={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(step){e.preventDefault();const p=i?B:A;move(i,p[0]+step[0],p[1]+step[1])}})
   });
   click(controls,i=>{if(!i){A=[2,5];B=[6,2]}else if(i===1)[A,B]=[B,A];else if(i===2){A=[4,-1];B=[-1,3]}else B=A.slice();set(controls,i===1?-1:i);draw()});
   draw()
 }
 function actions(lab){
   lab.innerHTML=header(words[21],words[22])+row(['a + b','a − b','2b','−b','a − 2b'])+plot+out;
   const {X,Y,d,h}=grid(-3,5,-4,4,36);
   click(val(lab,'.mb-row'),show);show(0);
   function show(i){
     const [a,b,m]=[[3,1,1],[3,1,-1],[0,0,2],[0,0,-1],[3,1,-2]][i],u=a+m,v=b+2*m;
     let s=d+arrow(X(0),Y(0),X(a),Y(b),blue);
     if(a)s+=txt(X(1.4),Y(.45)+(m>0?21:-10),'a',blue,15);
     const dir=Math.sign(m);
     for(let j=0;j<Math.abs(m);j++){
       const x=a+dir*j,y=b+dir*j*2;
       s+=arrow(X(x),Y(y),X(x+dir),Y(y+dir*2),red)+txt(X(x+dir/2)+18,Y(y+dir)+4,m>0?'b':'−b',red,14)
     }
     if(a)s+=arrow(X(0),Y(0),X(u),Y(v),ink,2.4);
     s+=dot(X(0),Y(0),ink,4)+dot(X(u),Y(v),ink)+txt(X(u)+(u>3?-5:0),Y(v)+(v>0?-10:20),xy(u,v));
     val(lab,'.mb-plot').innerHTML=svg(h,s,words[23]+xy(u,v));
     val(lab,'.mb-out').innerHTML='<strong>'+['(3 + 1; 1 + 2)','(3 − 1; 1 − 2)','(2 · 1; 2 · 2)','(−1; −2)','(3 − 2; 1 − 4)'][i]+(i===3?'':' = '+xy(u,v))+'</strong>'+[words[24],words[25],words[26],words[27],words[28]][i]
   }
 }
 function products(lab){
   lab.innerHTML=header(words[29],words[30])+row([words[31],words[32],words[33]],1)+plot+out;
   const {d,X,Y,h}=grid(-3,3,-2,3,47);
   function show(i){
     const [x,y]=[[1,2],[-1,2],[-2,1]][i],a=Math.atan2(1,2),b=Math.atan2(y,x);
     let s=d+path(t=>t,a,b,t=>X(0)+31*Math.cos(t),t=>Y(0)-31*Math.sin(t),muted,2);
     s+=arrow(X(0),Y(0),X(2),Y(1),blue,3)+arrow(X(0),Y(0),X(x),Y(y),red,3)+dot(X(0),Y(0),ink,4)+txt(X(2),Y(1)-12,'a',blue,15)+txt(X(x),Y(y)-13,'b '+xy(x,y),red,14);
     val(lab,'.mb-plot').innerHTML=svg(h,s,words[34]);
     val(lab,'.mb-out').innerHTML='<strong>2 · '+signed(x)+' + 1 · '+num(y)+' = '+num(2*x+y)+'</strong>'+[words[35],words[36],words[37]][i]+words[38]+num(2*x+y)+' / 5 = '+num((2*x+y)/5)+'.'
   }
   click(val(lab,'.mb-row'),show);show(1)
 }
 function paired(lab){
   lab.innerHTML=header(words[39],words[40])+row([words[41],words[42],words[43]])+plot+words[44]+row(['−1,5','−1','0','1','1,5'],1)+out;
   const slider=val(lab,'input'),tabs=lab.querySelectorAll('.mb-row'),keys=[-1.5,-1,0,1,1.5];
   let mode=0;
   function show(){
     const x=+slider.value,flip=mode===2?-1:1,flat=mode===1;
     const f=t=>flat?t*t*t/3:flip*(t*t*t-3*t),g=t=>flat?t*t:flip*(3*t*t-3);
     const X=t=>180+t*73,Y=t=>116-t*23,H=t=>mode===0?342-t*10:flat?374-t*23:294-t*10;
     let s=txt(13,23,words[45],ink,15,'start')+txt(347,23,'f(x) = '+num(f(x)),ink,14,'end')+txt(13,229,words[46],ink,15,'start')+txt(347,229,'f′(x) = '+num(g(x)),ink,14,'end');
     const ranges=flat?[[-2,0],[0,2]]:[[-2,-1],[-1,1],[1,2]];
     for(const [a,b] of ranges){
       const color=g((a+b)/2)>0?blue:red;
       s+='<rect x="'+X(a)+'" width="'+(X(b)-X(a))+'" y="43" height="144" fill="'+color+'" opacity=".055"/><rect x="'+X(a)+'" width="'+(X(b)-X(a))+'" y="244" height="141" fill="'+color+'" opacity=".055"/>'
     }
     for(const [F,hi,lo,ticks] of [[Y,43,187,[-2,-1,1,2]],[H,244,385,flat?[1,2,3,4]:[3,6,9,-3].map(n=>n*flip)]]){
       for(const y of ticks)s+=line(X(-2),F(y),X(2),F(y),lineColor,1)+txt(18,F(y)+4,num(y),muted,11,'end');
       for(let i=-2;i<=2;i++)if(i)s+=line(X(i),hi,X(i),lo,lineColor,1);
       s+=arrow(22,F(0),341,F(0),ink,1.3)+arrow(X(0),lo,X(0),hi-6,ink,1.3)+txt(344,F(0)-7,'x',ink,12);
       for(let i=-2;i<=2;i++)s+=txt(X(i)-(i===0?9:0),F(0)+(flat&&F===H?-8:17),num(i),ink,12)
     }
     const roots=flat?[0]:[-1,1];
     for(const r of roots)if(r!==0)s+=line(X(r),43,X(r),187,muted,1,'4 5')+line(X(r),244,X(r),385,muted,1,'4 5');
     for(const [a,b] of ranges){
       const pos=g((a+b)/2)>0,c=pos?blue:red;
       s+=path(f,a,b,X,Y,c,3)+path(g,a,b,X,H,c,3);
       s+=txt(X((a+b)/2),201,pos?words[47]:words[48],c,12)+txt(X((a+b)/2),403,pos?words[49]:words[50],c,12)
     }
     for(const r of roots)s+=dot(X(r),Y(f(r)),ink,4)+dot(X(r),H(0),ink,4);
     const dx=Math.min(.57,1.16/Math.max(.1,Math.abs(g(x))));
     let a=Math.max(-2.1,x-dx),b=Math.min(2.1,x+dx),t=z=>f(x)+g(x)*(z-x);
     s+=line(X(x),43,X(x),187,ink,1.5,'5 4')+line(X(x),244,X(x),385,ink,1.5,'5 4');
     s+=line(X(a),Y(t(a)),X(b),Y(t(b)),ink,2.4);
     s+=dot(X(x),Y(f(x)),ink,6.1)+dot(X(x),H(g(x)),ink,6.1);
     val(lab,'.mb-plot').innerHTML=svg(416,s,words[51]+num(x));
     val(lab,'.mb-slide b').textContent='x = '+num(x);
     set(tabs[1],keys.indexOf(x));
     const stat=g(x)===0?(flat?[words[52],words[53]]:x*flip<0?[words[54]+num(x),words[55]+num(f(x))+'.']:[words[56]+num(x),words[57]+num(f(x))+'.']):g(x)>0?[words[58],words[59]]:[words[60],words[61]];
     val(lab,'.mb-out').innerHTML='<strong>'+stat[0]+'</strong>'+stat[1]+'<p class="mb-note">'+['f(x) = x³ − 3x,   f′(x) = 3x² − 3','f(x) = x³ / 3,   f′(x) = x²','f(x) = 3x − x³,   f′(x) = 3 − 3x²'][mode]+'</p>';
   }
   slider.addEventListener('input',show);
   click(tabs[0],i=>{mode=i;slider.value=i===1?0:-1;show()});
   click(tabs[1],i=>{slider.value=keys[i];show()});show()
 }
 function example(lab){
   const fn=lab.dataset.mb==='spots';
   const pts=[-3,-2,-1,0,1,2,3],letters=['A','B','C','D','E','F','G'];
   const X=t=>180+t*46,Y=t=>119-t*23;
   const f=t=>Math.cos((t+2)*Math.PI/4)*2+1;
   const d=t=>-Math.PI/2*Math.sin((t+2)*Math.PI/4);
   const deriv=t=>(t*t-4)*t*t/(1.45*(t*t+1));
   const tasks=fn?[
     [words[62],[0,6],words[63]],
     [words[64],[2,3,4],words[65]],
     [words[66],[1,5],words[67]]
   ]:[
     [words[68],[1,3,5],words[69]],
     [words[70],[1],words[71]],
     [words[72],[5],words[73]]
   ];
   lab.innerHTML=header(fn?words[74]:words[75],fn?words[76]:words[77])+row(fn?[words[78],words[79],words[80]]:[words[81],words[82],words[83]])+'<div class="mb-question" style="margin:12px 0;font-weight:600"></div>'+plot+row(fn?letters:pts.map(num),-1)+words[84];
   const tabs=lab.querySelectorAll('.mb-row'), feedback=val(lab,'.mb-feedback');
   let task=0,selected=new Set,shown=false;
   function draw(){
     let s='';
     for(let i=-3;i<=3;i++)s+=line(X(i),17,X(i),195,lineColor,1);
     for(let i=-3;i<=4;i++)s+=line(22,Y(i),338,Y(i),lineColor,1);
     s+=arrow(16,Y(0),345,Y(0),ink,1.4)+arrow(X(0),196,X(0),11,ink,1.4)+txt(345,Y(0)-8,'x');
     s+=path(fn?f:deriv,-3.04,3.04,X,Y,ink,2.6);
     if(!fn&&shown){
       for(const [a,b,c,sgn] of [[-3,-2,blue,'+'],[-2,0,red,'−'],[0,2,red,'−'],[2,3,blue,'+']]){
        s+=path(deriv,a,b,X,Y,c,3.5)+txt(X((a+b)/2),180,sgn,c,19)
       }
     }
     pts.forEach((v,j)=>{
       const act=selected.has(j),col=act?blue:ink,k=fn?f(v):0,x=X(v),y=Y(k);
       if(fn&&shown&&act)s+=line(X(v-.46),Y(k-.46*d(v)),X(v+.46),Y(k+.46*d(v)),d(v)<-1e-6?red:blue,3);
       if(fn||j%2||act)s+=dot(x,y,col,act?7:4);
       s+=txt(x,fn?y+(j===5?23:-14):y+(j===2||j===4?-10:20),fn?letters[j]:num(v),col,14);
       s+='<rect x="'+(x-22)+'" y="12" width="44" height="180" fill="transparent" style="cursor:pointer" data-pt="'+j+'"/>';
     });
     val(lab,'.mb-plot').innerHTML=svg(206,s,fn?words[85]:words[86]);
     tabs[1].querySelectorAll('button').forEach((el,j)=>el.setAttribute('aria-pressed',selected.has(j)));
     val(lab,'.mb-question').textContent=tasks[task][0]
   }
   function choose(j){if(shown)selected.clear();shown=false;feedback.textContent='';if(selected.has(j))selected.delete(j);else selected.add(j);draw()}
   click(tabs[0],j=>{task=j;selected.clear();shown=false;feedback.textContent='';draw()});
   click(tabs[1],choose);
   val(lab,'.mb-plot').addEventListener('click',e=>{if(e.target.hasAttribute('data-pt'))choose(+e.target.dataset.pt)});
   function reveal(correct){
     shown=true;selected=new Set(tasks[task][1]);draw();
     feedback.innerHTML='<b>'+(correct?words[87]:words[88])+tasks[task][1].map(j=>fn?letters[j]:num(pts[j])).join(', ')+'</b><p style="margin:5px 0">'+tasks[task][2]+'</p>'
   }
   val(lab,'.mb-see').onclick=()=>reveal(false);
   val(lab,'.mb-check').onclick=()=>{
     const keys=tasks[task][1];
     if(keys.length===selected.size&&keys.every(j=>selected.has(j)))reveal(true);
     else feedback.textContent=!selected.size?words[89]:fn?words[90]:words[91]
   };
   draw();
 }
 root.querySelectorAll('[data-mb]').forEach(lab=>{
   if(lab.dataset.ready)return;
   ({vector:vectors,ops:actions,scalar:products,pair:paired,spots:example,zeros:example})[lab.dataset.mb](lab);
   lab.dataset.ready='1'
 })
}

function teachGeometry(root) {
 const blue='var(--plus)',red='var(--mb-negative,#d32b45)',ink='var(--ink)',mute='var(--mute)',paper='var(--card)';
 const seg=(labels,cls)=>'<div class="qt-tabs '+cls+'">'+labels.map(v=>'<button type="button">'+v+'</button>').join('')+'</div>';
 function bind(box,cls,cb){box.querySelectorAll('.'+cls+' button').forEach((el,i)=>el.onclick=()=>cb(i))}
 function mark(box,cls,i){box.querySelectorAll('.'+cls+' button').forEach((el,j)=>el.setAttribute('aria-pressed',j===i))}
 const title=(x,y,s,color,size=15)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="middle" fill="'+color+'" font-weight="700" stroke="'+paper+'" stroke-width="4" paint-order="stroke">'+s+'</text>';
 const line=(u,v,c,w,cls='')=>'<path class="'+cls+'" d="M'+u+' L'+v+'" pathLength="1" stroke="'+c+'" stroke-linecap="round" stroke-width="'+w+'" fill="none"/>';
 const frac=(a,b)=>'<span class="qt-frac"><span>'+a+'</span><span>'+b+'</span></span>';
 const view=(h,body,label)=>'<svg role="img" aria-label="'+label+'" viewBox="0 0 320 '+h+'">'+body+'</svg>';
 const box=root.querySelector('.qt-trig');
 if(box){
   let angle=0,mode=0;
   box.innerHTML=seg([words[92],words[93],words[94]],'qt-mode')+'<div class="qt-draw"></div><div class="qt-switch">'+seg([words[95],words[96]],'qt-angle')+words[97];
   function draw(){
     mark(box,'qt-mode',mode);mark(box,'qt-angle',angle);
     const A=[53,176],B=[245,32],C=[245,176],sides=[[A,C,8],[B,C,6],[A,B,10]],name=['sin','cos','tg'][mode],letter=angle?'B':'A';
     const opposite=angle?0:1,near=1-opposite,top=mode===1?near:opposite,bottom=mode===2?near:2;
     const c=i=>i===top?blue:i===bottom?red:mute;
     let fig='<path d="M53 176 L245 32 V176Z" fill="var(--plus-soft)"/>';
     for(const [a,b] of sides)fig+=line(a,b,'var(--line)',3.5);
     fig+='<path d="M230 176V161H245" stroke="'+ink+'" fill="none" stroke-width="1.5"/>';
     fig+='<path class="qt-wedge" d="'+(angle?'M245 32 L245 72 A40 40 0 0 1 213 56Z':'M53 176 L93 176 A40 40 0 0 0 85 152Z')+'" stroke="'+ink+'" fill="'+blue+'" fill-opacity=".16" stroke-width="1.4"/>';
     for(const j of [top,bottom]){
        let [a,b]=sides[j];if(j===2&&angle)[a,b]=[b,a];
        fig+=line(a,b,c(j),4.6,j===top?'qt-trace':'qt-trace qt-later');
     }
     fig+=title(36,184,'A',angle?mute:ink,19)+title(257,25,'B',angle?ink:mute,19)+title(257,192,'C',mute,15);
     const labels=[[149,201],[266,111],[138,94]];
     for(let j=0;j<3;j++){
       const [x,y]=labels[j];
       fig+='<g class="'+(j===top?'qt-pop':j===bottom?'qt-pop qt-later':'')+'">'+title(x,y,sides[j][2],c(j),j===top||j===bottom?21:15)+'</g>';
     }
     fig+='<g transform="translate(121 78) rotate(-36.87)">'+title(0,0,words[98],c(2),13)+'</g>';
     fig+=title(269,161,'90°',mute,12);
     box.querySelector('.qt-draw').innerHTML=view(213,fig,words[99]+letter);
     const a=sides[top][2],b=sides[bottom][2],o=a/b;
     const textTop=mode===1?words[100]:words[101],textBottom=mode===2?words[100]:words[98];
     const number=Number.isInteger(100*o)?String(o).replace('.',','): '4/3';
     const idea=mode===0?words[102]+letter+'.':mode===1?words[103]+letter+'.':words[104];
     let formula='<div class="qt-formula"><b>'+name+' '+letter+'</b> = '+frac(textTop,textBottom)+'</div>';
     formula+='<div class="qt-formula qt-example"><b>'+name+' '+letter+'</b> = '+(mode===2?frac('sin '+letter,'cos '+letter)+' = ':'')+frac(a,b)+' = <b>'+number+'</b></div>';
     box.querySelector('.qt-result').innerHTML='<div class="qt-tip">'+idea+'</div>'+formula;
   }
   bind(box,'qt-mode',i=>{mode=i;draw()});bind(box,'qt-angle',i=>{angle=i;draw()});box.querySelector('.qt-replay').onclick=draw;draw();
 }
 const py=root.querySelector('.qt-pyth');
 if(py){
   py.innerHTML=seg([words[105],words[106],words[107]],'qt-task')+'<div class="qt-draw"></div><div class="qt-result" aria-live="polite"></div>';
   function change(i){
     mark(py,'qt-task',i);
     let fig='';
     const A=[108,192],B=[212,114],C=[212,192];
     for(const [k,poly,x,y,num,tint] of [[0,'108,192 212,192 212,296 108,296',160,252,'64',blue],[1,'212,192 212,114 290,114 290,192',251,161,'36',blue],[2,'108,192 212,114 134,10 30,88',120,109,'100',red]]){
       const unknown=i===1&&k===2||i===2&&k===1;
       fig+='<g class="qt-square qt-s'+k+'"><polygon points="'+poly+'" fill="'+tint+'" fill-opacity=".09" stroke="'+tint+'" stroke-width="1.6"/>'+title(x,y,unknown?'?':num,tint,23)+'</g>';
     }
     fig+=line(A,B,red,4)+line(A,C,blue,4)+line(B,C,blue,4)+'<path d="M198 192V178H212" fill="none" stroke="'+ink+'" stroke-width="1.6"/>';
     fig+=title(160,181,'8',blue,15)+title(199,159,i===2?'?':'6',blue,15)+title(150,145,i===1?'?':'10',red,16);
     py.querySelector('.qt-draw').innerHTML=view(308,fig,words[108]);
     const steps=[
      [words[109],'6² + 8² = 10²','36 + 64 = 100'],
      [words[110],'c² = 36 + 64 = 100','c = √100 = 10'],
      [words[111],'a² = 100 − 64 = 36','a = √36 = 6']
     ][i];
     py.querySelector('.qt-result').innerHTML='<div class="qt-tip">'+steps[0]+'</div><div class="qt-eq">'+steps[1]+'</div><div class="qt-eq qt-late-eq">'+steps[2]+'</div>';
   }
   bind(py,'qt-task',change);change(0)
 }
 const quiz=root.querySelector('.qt-quiz');
 if(quiz){
   const qs=[[words[112], ['6 / 10','8 / 10','6 / 8'],0,words[113]],[words[114], ['8 / 10','6 / 8','6 / 10'],2,words[115]],[words[116], ['8 / 6','6 / 8','6 / 10'],1,words[117]]];
   function show(i){
     const [q,v,k,h]=qs[i];
     quiz.innerHTML='<b>'+q+'</b> <span class="qt-count">'+(i+1)+' / 3</span>'+seg(v,'qt-answers')+'<div class="qt-fb" aria-live="polite"></div>';
     bind(quiz,'qt-answers',j=>{
       mark(quiz,'qt-answers',j);
       const f=quiz.querySelector('.qt-fb');
       f.innerHTML=(j===k?words[118]:words[119])+h+(j===k?'<button type="button">'+(i<2?words[120]:words[121])+'</button>':'');
       if(j===k)f.querySelector('button').onclick=()=>show((i+1)%3)
     })
   }
   show(0)
 }
}

function initQuick(root){
  teachGeometry(root);
  const items=root.querySelectorAll('.qt-math,.qt-trig,.qt-pyth');
  if('IntersectionObserver' in window){
    const ob=new IntersectionObserver(es=>es.forEach(e=>{
      if(!e.isIntersecting)return;
      const t=e.target;
      t.classList.add('qt-start');
      const b=t.querySelector('.qt-replay,.qt-task button[aria-pressed=true]');
      if(b)b.click();
      ob.unobserve(t);
    }),{threshold:.18});
    items.forEach(el=>ob.observe(el));
  }
}

    mbGraphs(root);initQuick(root);
  }

  /* полная теория — только с matbank Plus: забираем её у API и вставляем вместо замка */
  var lock = document.getElementById("thPlus"), API = document.body.getAttribute("data-api");
  if (!lock || !API) return;
  var tok = null; try { tok = localStorage.getItem("mb-token"); } catch (e) {}
  if (!tok) return;
  var msg = document.getElementById("thMsg");
  function currentUser(){try{return localStorage.getItem('mb-token')===tok;}catch(e){return false;}}
  const original=lock.innerHTML;
  function reset(){ if(!currentUser()) lock.innerHTML=original; }
  window.addEventListener('storage',reset);
  window.addEventListener('pageshow',reset);
  fetch(API + "/api/theory?key=" + encodeURIComponent(lock.dataset.key), { cache:"no-store", headers: { Authorization: "Bearer " + tok } })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { st: r.status, j: j }; }); })
    .then(function (x) {
      if (x.st === 200 && x.j.html && currentUser()) {
        lock.innerHTML = x.j.html;
        init(lock);
        try { mountShort(lock); } catch (e) { if (window.console) console.error(e); }   // сбой интерактива не должен прятать формулы
        var tex = function () { if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([lock]).catch(function () {}); };
        if (window.MathJax && MathJax.typesetPromise) tex(); else window.addEventListener("load", tex);
        if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
      } else if (x.st === 403 && msg) {
        msg.innerHTML = "Вы вошли, но Plus пока не подключён. Он открывается один раз и навсегда.";
      }
    }).catch(function () { if (msg) msg.textContent = "Не удалось связаться с сервером — обновите страницу."; });
})();
