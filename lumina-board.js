/* LUMINA PROJECT 2026 — Papan (whiteboard) untuk membahas soal.
   Sementara HANYA untuk akun di BOARD_USERS. Teks soal masuk ke papan lewat tombol "➕ Ke papan"
   (diteruskan langsung oleh skrip, TIDAK lewat clipboard) sehingga pengaman salin tetap utuh. */
(function(){
"use strict";
var BOARD_USERS=["Kampret"];
var COLORS=["#111827","#dc2626","#2563eb","#16a34a","#d97706","#7c3aed"];
var S={open:false,min:false,tool:"sel",color:COLORS[1],w:3,objs:[],sel:null,undo:[],redo:[],nid:1,push:{y:12},btn:null,panel:null,svg:null,drag:null,ta:null};
var NS="http://www.w3.org/2000/svg";
var mob=function(){return window.innerWidth<700;};
function me(){try{var s=window.Lumina&&Lumina.getSession&&Lumina.getSession();return s&&s.user||"";}catch(e){return "";}}
function allowed(){var u=String(me()).toLowerCase();return BOARD_USERS.some(function(x){return x.toLowerCase()===u;});}
function inExam(){ /* latihan.html: selalu; index.html: hanya saat halaman tes tampil */
  var ex=document.getElementById("exam");if(ex)return !ex.classList.contains("hidden");
  return !!document.querySelector(".card .q, .q");}

/* ---------- gaya ---------- */
var css=".lb-btn{position:fixed;right:12px;bottom:56px;z-index:9400;border:0;border-radius:999px;background:#1d4ed8;color:#fff;font:800 13px system-ui,sans-serif;padding:10px 14px;box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer}"+
".lb-panel{position:fixed;z-index:9450;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 36px rgba(0,0,0,.32);display:none;flex-direction:column;overflow:hidden;font:12px system-ui,sans-serif;color:#111827;-webkit-user-select:none;user-select:none;touch-action:none}"+
".lb-panel.on{display:flex}.lb-panel.mob{left:0!important;right:0!important;bottom:0!important;top:auto!important;width:100%!important;height:50vh!important;border-radius:14px 14px 0 0}"+
".lb-hd{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#1e293b;color:#fff;cursor:move;font-weight:800;touch-action:none}.lb-hd span{flex:1}"+
".lb-hd button{background:#334155;color:#fff;border:0;border-radius:6px;padding:3px 8px;font-size:12px;cursor:pointer}"+
".lb-tb{display:flex;flex-wrap:wrap;gap:4px;padding:5px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;align-items:center}"+
".lb-tb button,.lb-tb select{border:1px solid #cbd5e1;background:#fff;border-radius:7px;min-width:30px;height:30px;font-size:14px;cursor:pointer;padding:0 6px}"+
".lb-tb button.a{background:#1d4ed8;color:#fff;border-color:#1d4ed8}.lb-tb button:disabled{opacity:.35}"+
".lb-sw{width:22px!important;min-width:22px!important;height:22px!important;border-radius:50%!important;padding:0!important}.lb-sw.a{outline:2px solid #111827;outline-offset:1px}"+
".lb-sep{width:1px;height:20px;background:#cbd5e1;margin:0 2px}"+
".lb-body{position:relative;flex:1;min-height:120px;background:#fff;background-image:linear-gradient(#f1f5f9 1px,transparent 1px);background-size:100% 28px}"+
".lb-body svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}"+
".lb-rz{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#64748b 50%);touch-action:none;z-index:2}"+
".lb-panel.mob .lb-rz{display:none}"+
".lb-ta{position:absolute;z-index:3;border:2px solid #2563eb;border-radius:4px;font:15px system-ui,sans-serif;background:#fff;resize:none;-webkit-user-select:text;user-select:text;padding:2px 4px}"+
".lb-add{display:inline-block;margin-left:6px;vertical-align:middle;border:1px solid #93c5fd;background:#eff6ff;color:#1d4ed8;border-radius:999px;font:800 11px system-ui,sans-serif;padding:1px 8px;cursor:pointer;-webkit-user-select:none;user-select:none}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

/* ---------- util ---------- */
function el(t,a,p){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
function snap(){S.undo.push(JSON.stringify({o:S.objs,n:S.nid}));if(S.undo.length>200)S.undo.shift();S.redo=[];sync();}
function restore(j){var d=JSON.parse(j);S.objs=d.o;S.nid=d.n;if(S.sel&&!find(S.sel))S.sel=null;}
function undo(){if(!S.undo.length)return;S.redo.push(JSON.stringify({o:S.objs,n:S.nid}));restore(S.undo.pop());draw();sync();}
function redo(){if(!S.redo.length)return;S.undo.push(JSON.stringify({o:S.objs,n:S.nid}));restore(S.redo.pop());draw();sync();}
function find(id){for(var i=0;i<S.objs.length;i++)if(S.objs[i].id===id)return S.objs[i];return null;}
function pt(e){var r=S.svg.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
var cv=document.createElement("canvas").getContext("2d");
function wrap(o){cv.font=(o.fs||15)+"px system-ui,sans-serif";var maxw=Math.max(40,o.w-8),out=[];
  String(o.text).split("\n").forEach(function(par){var words=par.split(/\s+/),line="";
    words.forEach(function(w){var t=line?line+" "+w:w;if(cv.measureText(t).width>maxw&&line){out.push(line);line=w;}else line=t;});out.push(line);});return out;}
function lineH(o){return Math.round((o.fs||15)*1.35);}
function textH(o){return wrap(o).length*lineH(o)+8;}
function bbox(o){
  if(o.t==="line")return {x:Math.min(o.x1,o.x2),y:Math.min(o.y1,o.y2),w:Math.abs(o.x2-o.x1),h:Math.abs(o.y2-o.y1)};
  if(o.t==="pen"||o.t==="hl"){var xs=o.pts.map(function(p){return p[0];}),ys=o.pts.map(function(p){return p[1];});var x=Math.min.apply(0,xs),y=Math.min.apply(0,ys);return {x:x,y:y,w:Math.max.apply(0,xs)-x,h:Math.max.apply(0,ys)-y};}
  if(o.t==="text")return {x:o.x,y:o.y,w:o.w,h:textH(o)};
  return {x:o.x,y:o.y,w:o.w,h:o.h};}
function dseg(p,a,b,c,d){var dx=c-a,dy=d-b,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p.x-a)*dx+(p.y-b)*dy)/l)):0;var X=a+t*dx,Y=b+t*dy;return Math.hypot(p.x-X,p.y-Y);}
function hit(o,p,tol){
  if(o.t==="line")return dseg(p,o.x1,o.y1,o.x2,o.y2)<=tol+o.w/2;
  if(o.t==="pen"||o.t==="hl"){for(var i=1;i<o.pts.length;i++)if(dseg(p,o.pts[i-1][0],o.pts[i-1][1],o.pts[i][0],o.pts[i][1])<=tol+o.w/2)return true;return o.pts.length===1&&Math.hypot(p.x-o.pts[0][0],p.y-o.pts[0][1])<=tol+o.w;}
  var b=bbox(o);
  if(o.t==="ell"){var rx=b.w/2+tol,ry=b.h/2+tol,nx=(p.x-b.x-b.w/2)/rx,ny=(p.y-b.y-b.h/2)/ry;return nx*nx+ny*ny<=1;}
  return p.x>=b.x-tol&&p.x<=b.x+b.w+tol&&p.y>=b.y-tol&&p.y<=b.y+b.h+tol;}
function topAt(p){for(var i=S.objs.length-1;i>=0;i--)if(hit(S.objs[i],p,mob()?10:6))return S.objs[i];return null;}

/* ---------- gambar ---------- */
function draw(){
  var svg=S.svg;if(!svg)return;while(svg.firstChild)svg.removeChild(svg.firstChild);
  var defs=el("defs",{},svg);
  S.objs.forEach(function(o){
    var g=el("g",{},svg),c=o.color,dash=o.dash?"8 6":"none";
    if(o.t==="pen"||o.t==="hl"){var d="M"+o.pts.map(function(p){return p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" L");if(o.pts.length===1)d+=" l0.1 0";
      el("path",{d:d,fill:"none",stroke:c,"stroke-width":o.w,"stroke-linecap":"round","stroke-linejoin":"round",opacity:o.t==="hl"?0.35:1},g);}
    else if(o.t==="line"){
      var m=el("marker",{id:"lbm"+o.id,markerWidth:8,markerHeight:8,refX:6,refY:4,orient:"auto",markerUnits:"strokeWidth"},defs);el("path",{d:"M0 0L8 4L0 8z",fill:c},m);
      el("line",{x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,stroke:c,"stroke-width":o.w,"stroke-linecap":"round","stroke-dasharray":dash,"marker-end":o.arrow?"url(#lbm"+o.id+")":""},g);}
    else if(o.t==="rect")el("rect",{x:o.x,y:o.y,width:o.w,height:o.h,fill:"none",stroke:c,"stroke-width":o.w2||3,"stroke-dasharray":dash,rx:3},g);
    else if(o.t==="ell")el("ellipse",{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2,fill:"none",stroke:c,"stroke-width":o.w2||3,"stroke-dasharray":dash},g);
    else if(o.t==="text"){var ls=wrap(o),h=lineH(o);
      if(o.box)el("rect",{x:o.x,y:o.y,width:o.w,height:textH(o),fill:"#f8fafc",stroke:"#cbd5e1",rx:4},g);
      ls.forEach(function(l,i){var t=el("text",{x:o.x+4,y:o.y+4+(i+1)*h-5,fill:c,"font-size":o.fs||15,"font-family":"system-ui,sans-serif"},g);t.textContent=l;t.style.userSelect="none";});}
  });
  var s=find(S.sel);if(s){var b=bbox(s),pad=4;
    if(s.t==="line"){[[s.x1,s.y1,1],[s.x2,s.y2,2]].forEach(function(h){el("circle",{cx:h[0],cy:h[1],r:mob()?11:8,fill:"#fff",stroke:"#2563eb","stroke-width":2.5},svg);});}
    else{el("rect",{x:b.x-pad,y:b.y-pad,width:b.w+pad*2,height:b.h+pad*2,fill:"none",stroke:"#2563eb","stroke-width":1.5,"stroke-dasharray":"4 3"},svg);
      if(s.t==="rect"||s.t==="ell"||s.t==="text")el("rect",{x:b.x+b.w-6,y:b.y+b.h-6,width:mob()?18:13,height:mob()?18:13,fill:"#fff",stroke:"#2563eb","stroke-width":2.5},svg);}
  }
}
function hdl(p){var s=find(S.sel);if(!s)return null;var r=mob()?16:11;
  if(s.t==="line"){if(Math.hypot(p.x-s.x1,p.y-s.y1)<=r)return "p1";if(Math.hypot(p.x-s.x2,p.y-s.y2)<=r)return "p2";return null;}
  if(s.t==="rect"||s.t==="ell"||s.t==="text"){var b=bbox(s);if(Math.abs(p.x-(b.x+b.w))<=r&&Math.abs(p.y-(b.y+b.h))<=r)return "br";}return null;}

/* ---------- interaksi papan ---------- */
function down(e){
  if(S.ta)commitText();
  var p=pt(e);S.svg.setPointerCapture&&S.svg.setPointerCapture(e.pointerId);e.preventDefault();
  var t=S.tool;
  if(t==="pen"||t==="hl"){var o={id:S.nid++,t:t,color:S.color,w:t==="hl"?Math.max(14,S.w*4):S.w,pts:[[p.x,p.y]]};S.objs.push(o);S.drag={k:"draw",o:o,pre:JSON.stringify({o:S.objs.slice(0,-1),n:S.nid-1})};draw();return;}
  if(t==="line"){var l={id:S.nid++,t:"line",color:S.color,w:S.w,x1:p.x,y1:p.y,x2:p.x,y2:p.y,dash:0,arrow:0};S.objs.push(l);S.drag={k:"new",o:l,pre:JSON.stringify({o:S.objs.slice(0,-1),n:S.nid-1})};S.sel=l.id;draw();return;}
  if(t==="rect"||t==="ell"){var r={id:S.nid++,t:t,color:S.color,w2:S.w,x:p.x,y:p.y,w:1,h:1,dash:0,ox:p.x,oy:p.y};S.objs.push(r);S.drag={k:"newshape",o:r,pre:JSON.stringify({o:S.objs.slice(0,-1),n:S.nid-1})};S.sel=r.id;draw();return;}
  if(t==="text"){var hit0=topAt(p);if(hit0&&hit0.t==="text"){S.sel=hit0.id;draw();editText(hit0);return;}openText(p);return;}
  if(t==="era"){S.drag={k:"era",changed:false,pre:JSON.stringify({o:S.objs,n:S.nid})};eraseAt(p);return;}
  /* pilih/geser */
  var h=hdl(p);if(h){S.drag={k:"h",h:h,o:find(S.sel),pre:JSON.stringify({o:S.objs,n:S.nid}),moved:false};return;}
  var o2=topAt(p);S.sel=o2?o2.id:null;draw();sync();
  if(o2)S.drag={k:"move",o:o2,last:p,pre:JSON.stringify({o:S.objs,n:S.nid}),moved:false};
}
function eraseAt(p){var n=S.objs.length;S.objs=S.objs.filter(function(o){return !hit(o,p,mob()?12:8);});if(S.objs.length!==n){S.drag.changed=true;if(!find(S.sel))S.sel=null;draw();}}
function move(e){var d=S.drag;if(!d)return;var p=pt(e);e.preventDefault();
  if(d.k==="draw"){d.o.pts.push([p.x,p.y]);draw();}
  else if(d.k==="new"){d.o.x2=p.x;d.o.y2=p.y;draw();}
  else if(d.k==="newshape"){var o=d.o;o.x=Math.min(o.ox,p.x);o.y=Math.min(o.oy,p.y);o.w=Math.abs(p.x-o.ox);o.h=Math.abs(p.y-o.oy);draw();}
  else if(d.k==="era")eraseAt(p);
  else if(d.k==="move"){var dx=p.x-d.last.x,dy=p.y-d.last.y;d.last=p;d.moved=true;shift(d.o,dx,dy);draw();}
  else if(d.k==="h"){d.moved=true;var o=d.o;
    if(d.h==="p1"){o.x1=p.x;o.y1=p.y;}else if(d.h==="p2"){o.x2=p.x;o.y2=p.y;}
    else{var b=bbox(o);o.w=Math.max(24,p.x-b.x);if(o.t!=="text")o.h=Math.max(24,p.y-b.y);}
    draw();}
}
function shift(o,dx,dy){if(o.t==="line"){o.x1+=dx;o.x2+=dx;o.y1+=dy;o.y2+=dy;}else if(o.pts)o.pts.forEach(function(q){q[0]+=dx;q[1]+=dy;});else{o.x+=dx;o.y+=dy;}}
function up(e){var d=S.drag;if(!d)return;S.drag=null;
  var keep=true;
  if(d.k==="new"&&Math.hypot(d.o.x2-d.o.x1,d.o.y2-d.o.y1)<6){S.objs=S.objs.filter(function(o){return o!==d.o;});S.sel=null;keep=false;}
  if(d.k==="newshape"&&(d.o.w<8||d.o.h<8)){S.objs=S.objs.filter(function(o){return o!==d.o;});S.sel=null;keep=false;}
  if(d.k==="newshape"&&keep){delete d.o.ox;delete d.o.oy;}
  if(keep&&(d.k==="draw"||d.k==="new"||d.k==="newshape"||(d.k==="era"&&d.changed)||((d.k==="move"||d.k==="h")&&d.moved))){S.undo.push(d.pre);if(S.undo.length>200)S.undo.shift();S.redo=[];}
  if(d.k==="new"||d.k==="newshape"){S.tool="sel";}
  draw();sync();}

/* ---------- teks ---------- */
function openText(p,o){
  var ta=document.createElement("textarea");ta.className="lb-ta";ta.value=o?o.text:"";ta.style.left=(o?o.x:p.x)+"px";ta.style.top=(o?o.y:p.y)+"px";
  var w=o?o.w:Math.min(220,S.svg.clientWidth-p.x-6);ta.style.width=Math.max(90,w)+"px";ta.style.height="64px";
  S.svg.parentNode.appendChild(ta);S.ta=ta;ta._o=o||null;ta._p=p;ta.focus();
  ta.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape"){ta._cancel=1;ta.blur();}});
  ta.addEventListener("blur",function(){setTimeout(commitText,0);});
}
function editText(o){openText(null,o);}
function commitText(){var ta=S.ta;if(!ta)return;S.ta=null;var v=ta.value.trim(),o=ta._o;if(ta.parentNode)ta.parentNode.removeChild(ta);if(ta._cancel||(!v&&!o))return;
  if(o){if(v===o.text)return;snap_pre();if(!v)S.objs=S.objs.filter(function(x){return x!==o;});else o.text=v;S.sel=v?o.id:null;}
  else{snap_pre();var n={id:S.nid++,t:"text",color:S.color,x:ta._p.x,y:ta._p.y,w:Math.max(90,parseInt(ta.style.width)||200),text:v,fs:15};S.objs.push(n);S.sel=n.id;}
  S.tool="sel";draw();sync();}
function snap_pre(){/* simpan keadaan sebelum perubahan teks */
  var cur=S.objs.map(function(o){return o;});S.undo.push(JSON.stringify({o:S.objs,n:S.nid}));S.redo=[];}

/* ---------- aksi ---------- */
function act(a){var s=find(S.sel);
  if(a==="undo")return undo();if(a==="redo")return redo();
  if(a==="clear"){if(!S.objs.length)return;if(!confirm("Hapus SEMUA isi papan? (masih bisa di-undo)"))return;snap();S.objs=[];S.sel=null;draw();sync();return;}
  if(a==="close"){S.open=false;render();return;}
  if(a==="min"){S.min=!S.min;render();return;}
  if(!s)return;
  if(a==="del"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.sel=null;}
  else if(a==="dup"){snap();var c=JSON.parse(JSON.stringify(s));c.id=S.nid++;shift(c,16,16);S.objs.push(c);S.sel=c.id;}
  else if(a==="front"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.objs.push(s);}
  else if(a==="back"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.objs.unshift(s);}
  else if(a==="dash"){snap();s.dash=s.dash?0:1;}
  else if(a==="arrow"&&s.t==="line"){snap();s.arrow=s.arrow?0:1;}
  draw();sync();}
function setColor(c){S.color=c;var s=find(S.sel);if(s){snap();s.color=c;draw();}sync();}
function setW(v){S.w=v;var s=find(S.sel);if(s){snap();if(s.t==="rect"||s.t==="ell")s.w2=v;else if(s.t==="line"||s.t==="pen")s.w=v;else if(s.t==="hl")s.w=Math.max(14,v*4);draw();}}

/* ---------- Ke papan ---------- */
function toBoard(text){text=String(text||"").replace(/\s+\n/g,"\n").replace(/[ \t]+/g," ").trim();if(!text)return;
  S.open=true;S.min=false;render();
  var W=S.svg.clientWidth||320,w=Math.max(120,Math.min(W-24,mob()?W-24:340));
  var y=S.push.y;var o={id:S.nid++,t:"text",color:"#111827",x:12,y:y,w:w,text:text,fs:14,box:1};
  var h=textH(o);var H=S.svg.clientHeight||300;if(y+h>H-10){y=12+((S.objs.length*14)%Math.max(20,H/3));o.y=y;}
  snap_pre();S.objs.push(o);S.push.y=o.y+h+10;if(S.push.y>H-30)S.push.y=12;S.sel=o.id;S.tool="sel";draw();sync();}
function cleanText(n){var c=n.cloneNode(true);[].forEach.call(c.querySelectorAll(".lb-add,.ln,button,audio,script"),function(x){x.parentNode.removeChild(x);});
  var t=c.innerText!=null?c.innerText:c.textContent;return t||c.textContent;}
function attach(){
  if(!allowed()||!inExam())return;
  var targets=[].slice.call(document.querySelectorAll(".pass, .ex-pass, .q .t, .q-text, label.opt, .options label, .ex-opt"));
  targets.forEach(function(n){
    if(n.dataset.lbDone||n.closest("#lb-panel"))return;
    /* jangan duplikat bila induknya juga target (mis. .ex-pass berisi .pass-body) */
    if(n.classList.contains("ex-pass")&&n.querySelector(".lb-add"))return;
    n.dataset.lbDone="1";
    var b=document.createElement("span");b.className="lb-add";b.textContent="➕ Ke papan";b.setAttribute("role","button");
    var go=function(e){e.preventDefault();e.stopPropagation();toBoard(cleanText(n));};
    b.addEventListener("click",go);b.addEventListener("pointerdown",function(e){e.stopPropagation();});
    if(n.matches("label"))b.addEventListener("mousedown",function(e){e.preventDefault();});
    if(n.matches(".pass,.ex-pass")&&n.firstChild)n.insertBefore(b,n.firstChild);else n.appendChild(b);
  });
}

/* ---------- panel ---------- */
var TOOLS=[["sel","✋","Pilih / geser"],["pen","✏️","Pena"],["hl","🖍️","Stabilo"],["era","🧽","Penghapus"],["line","╱","Garis (tarik ujungnya)"],["rect","▭","Kotak"],["ell","◯","Lingkaran"],["text","T","Ketik"]];
function build(){
  var b=document.createElement("button");b.className="lb-btn";b.type="button";b.id="lb-btn";b.textContent="✏️ Papan";b.style.display="none";b.onclick=function(){S.open=!S.open;S.min=false;render();};document.body.appendChild(b);S.btn=b;
  var p=document.createElement("div");p.className="lb-panel";p.id="lb-panel";
  p.innerHTML='<div class="lb-hd" id="lb-hd"><span>✏️ Papan</span><button data-a="min" title="Kecilkan">▁</button><button data-a="close" title="Tutup">✕</button></div>'+
   '<div class="lb-tb" id="lb-tb"></div><div class="lb-body" id="lb-body"><svg id="lb-svg"></svg><div class="lb-rz" id="lb-rz"></div></div>';
  document.body.appendChild(p);S.panel=p;S.svg=p.querySelector("#lb-svg");
  p.style.left=Math.max(8,window.innerWidth-440)+"px";p.style.top="70px";p.style.width="420px";p.style.height="460px";
  var tb=p.querySelector("#lb-tb"),h="";
  TOOLS.forEach(function(t){h+='<button data-t="'+t[0]+'" title="'+t[2]+'">'+t[1]+'</button>';});
  h+='<span class="lb-sep"></span>';COLORS.forEach(function(c){h+='<button class="lb-sw" data-c="'+c+'" style="background:'+c+'"></button>';});
  h+='<select id="lb-w" title="Tebal"><option value="2">tipis</option><option value="3" selected>sedang</option><option value="6">tebal</option></select><span class="lb-sep"></span>'+
   '<button data-a="undo" title="Undo">↶</button><button data-a="redo" title="Redo">↷</button><span class="lb-sep"></span>'+
   '<button data-a="dup" title="Gandakan">⧉</button><button data-a="front" title="Ke depan">⬆</button><button data-a="back" title="Ke belakang">⬇</button><button data-a="dash" title="Putus-putus">┅</button><button data-a="arrow" title="Panah">➝</button><button data-a="del" title="Hapus yang dipilih">🗑</button><button data-a="clear" title="Kosongkan papan">🧹</button>';
  tb.innerHTML=h;
  p.addEventListener("click",function(e){var x=e.target.closest("button");if(!x)return;
    if(x.dataset.t){S.tool=x.dataset.t;if(S.tool!=="sel"&&S.tool!=="text")S.sel=null;draw();sync();}
    else if(x.dataset.c)setColor(x.dataset.c);else if(x.dataset.a)act(x.dataset.a);});
  p.querySelector("#lb-w").addEventListener("change",function(e){setW(+e.target.value);});
  S.svg.addEventListener("pointerdown",down);S.svg.addEventListener("pointermove",move);S.svg.addEventListener("pointerup",up);S.svg.addEventListener("pointercancel",up);
  S.svg.addEventListener("dblclick",function(e){var o=topAt(pt(e));if(o&&o.t==="text"){S.sel=o.id;draw();editText(o);}});
  /* geser & ubah ukuran panel */
  var hd=p.querySelector("#lb-hd"),dr=null;
  hd.addEventListener("pointerdown",function(e){if(e.target.closest("button")||mob())return;dr={x:e.clientX-p.offsetLeft,y:e.clientY-p.offsetTop};hd.setPointerCapture(e.pointerId);});
  hd.addEventListener("pointermove",function(e){if(!dr)return;p.style.left=Math.max(0,Math.min(window.innerWidth-80,e.clientX-dr.x))+"px";p.style.top=Math.max(0,Math.min(window.innerHeight-40,e.clientY-dr.y))+"px";});
  hd.addEventListener("pointerup",function(){dr=null;});
  var rz=p.querySelector("#lb-rz"),rs=null;
  rz.addEventListener("pointerdown",function(e){rs={x:e.clientX,y:e.clientY,w:p.offsetWidth,h:p.offsetHeight};rz.setPointerCapture(e.pointerId);e.stopPropagation();});
  rz.addEventListener("pointermove",function(e){if(!rs)return;p.style.width=Math.max(260,rs.w+e.clientX-rs.x)+"px";p.style.height=Math.max(220,rs.h+e.clientY-rs.y)+"px";draw();});
  rz.addEventListener("pointerup",function(){rs=null;});
  window.addEventListener("resize",render);
}
function sync(){var p=S.panel;if(!p)return;
  [].forEach.call(p.querySelectorAll("[data-t]"),function(b){b.classList.toggle("a",b.dataset.t===S.tool);});
  [].forEach.call(p.querySelectorAll("[data-c]"),function(b){b.classList.toggle("a",b.dataset.c===S.color);});
  var s=find(S.sel);
  [].forEach.call(p.querySelectorAll("[data-a]"),function(b){var a=b.dataset.a;
    if(a==="undo")b.disabled=!S.undo.length;else if(a==="redo")b.disabled=!S.redo.length;
    else if(a==="dup"||a==="front"||a==="back"||a==="del")b.disabled=!s;
    else if(a==="dash")b.disabled=!s||!(s.t==="line"||s.t==="rect"||s.t==="ell");
    else if(a==="arrow")b.disabled=!s||s.t!=="line";});}
function render(){
  if(!S.panel)return;var ok=allowed()&&inExam();
  S.btn.style.display=ok&&!S.open?"block":"none";
  var on=ok&&S.open;S.panel.classList.toggle("on",on);S.panel.classList.toggle("mob",mob());
  var body=S.panel.querySelector("#lb-body"),tb=S.panel.querySelector("#lb-tb");
  body.style.display=tb.style.display=S.min?"none":"";
  if(S.min){S.panel.style.height="auto";}else if(S.panel.style.height==="auto")S.panel.style.height="460px";
  try{document.body.style.paddingBottom=(on&&mob()&&!S.min)?"52vh":"";}catch(e){}
  if(on){draw();sync();}}
function reset(){S.objs=[];S.undo=[];S.redo=[];S.sel=null;S.push.y=12;S.tool="sel";if(S.ta){S.ta.parentNode&&S.ta.parentNode.removeChild(S.ta);S.ta=null;}if(S.svg)draw();sync();}

function tick(){if(!S.panel&&allowed())build();if(S.panel){attach();render();}}
var tm=null;function later(){clearTimeout(tm);tm=setTimeout(tick,150);}
function init(){new MutationObserver(function(m){for(var i=0;i<m.length;i++){var t=m[i].target;if(t&&t.closest&&t.closest("#lb-panel"))continue;later();return;}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
  setInterval(tick,2000);tick();}
window.LuminaBoard={reset:reset,toBoard:toBoard,_state:S,_allowed:allowed};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
