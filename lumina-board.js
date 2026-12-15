/* LUMINA PROJECT 2026 — Papan (whiteboard) untuk membahas soal Structure.
   Sementara HANYA untuk akun di BOARD_USERS. Teks soal masuk ke papan lewat tombol "+"
   (diteruskan langsung oleh skrip, TIDAK lewat clipboard) sehingga pengaman salin tetap utuh. */
(function(){
"use strict";
var BOARD_USERS=["Kampret"];
var COLORS=["#111827","#dc2626","#2563eb","#16a34a","#d97706","#7c3aed"];
var S={mode:"box",ox:0,oy:0,wide:null,open:false,min:false,tool:"sel",color:COLORS[0],w:0.8,pt:11,ept:14,cur:null,objs:[],sel:null,undo:[],redo:[],nid:1,push:{y:12},btn:null,panel:null,svg:null,drag:null,ta:null};
var NS="http://www.w3.org/2000/svg";
var mob=function(){return window.innerWidth<700;};
function me(){try{var s=window.Lumina&&Lumina.getSession&&Lumina.getSession();return s&&s.user||"";}catch(e){return "";}}
function sess(){try{return window.Lumina&&Lumina.getSession&&Lumina.getSession()||null;}catch(e){return null;}}
var hostFlag=null;   /* null = belum diketahui (dianggap aktif), false = dimatikan admin */
function loadFlag(){
  var s=sess();if(!s||s.type!=="tutor"||!window.Lumina||!Lumina.api)return;
  try{var c=JSON.parse(sessionStorage.getItem("lbOn")||"null");if(c&&c.u===s.user&&Date.now()-c.t<300000){hostFlag=c.on;return;}}catch(e){}
  Lumina.api("boardGet",{}).then(function(r){hostFlag=!!(r&&r.on);try{sessionStorage.setItem("lbOn",JSON.stringify({u:s.user,t:Date.now(),on:hostFlag}));}catch(e){}}).catch(function(){});
}
function isHost(){var s=sess();return !!s&&(s.role==="admin"||(s.type==="tutor"&&hostFlag!==false));}
function allowed(){var u=String(me()).toLowerCase();return isHost()||BOARD_USERS.some(function(x){return x.toLowerCase()===u;});}
function onMat(){var p=document.querySelector(".page:not(.hidden)");var id=p?p.id:"";return id==="materials"||id.indexOf("mat-")===0;}
function inExam(){if(isHost()&&(onMat()||document.body.hasAttribute("data-lumina-lesson")))return true;var rn=document.getElementById("run");if(isHost()&&rn&&!rn.classList.contains("hidden"))return true;var ex=document.getElementById("exam");if(ex)return !ex.classList.contains("hidden");return !!document.querySelector(".q");}
function isSeg(o){return o.t==="line"||o.t==="brace";}

/* ---------- gaya ---------- */
var css=".lb-btn{position:fixed;right:10px;bottom:52px;z-index:9400;border:0;border-radius:999px;background:#1d4ed8;color:#fff;font:700 11px system-ui,sans-serif;padding:6px 10px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer}"+
".lb-panel{position:fixed;z-index:9450;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;font:11px system-ui,sans-serif;color:#111827;-webkit-user-select:none;user-select:none;touch-action:none}"+
".lb-wide{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9300;display:none}.lb-wide svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}.lb-panel.wide{height:auto!important}.lb-panel.wide .lb-body{display:none!important}"+
".lb-panel.on{display:flex}.lb-panel.mob{left:0!important;right:0!important;bottom:0!important;top:auto!important;width:100%!important;height:50vh!important;border-radius:12px 12px 0 0}"+
".lb-hd{display:flex;align-items:center;gap:5px;padding:3px 7px;background:#1e293b;color:#fff;cursor:move;font-weight:700;font-size:11px;touch-action:none}.lb-hd span{flex:1}.lb-modeb{background:#1d4ed8!important;font-weight:700;white-space:nowrap}.lb-modeb.w{background:#16a34a!important}.lb-modeb.c{background:#d97706!important}"+
".lb-kio{display:none;align-items:center;gap:2px;font-size:10px;font-weight:700;color:#fff;cursor:pointer;white-space:nowrap}.lb-kio input{margin:0;width:12px;height:12px}.lb-ttl{text-align:center}"+
".lb-led{width:10px;height:10px;border-radius:50%;background:#dc2626;box-shadow:0 0 0 1px #fff6;flex:none}.lb-led.on{background:#22c55e;box-shadow:0 0 7px 2px #22c55e99}.lb-tutb{background:#475569!important;font-weight:700}.lb-tutb.on{background:#15803d!important}"+
".lb-hd button{background:#334155;color:#fff;border:0;border-radius:5px;padding:1px 7px;font-size:11px;cursor:pointer}"+
".lb-tb{display:flex;flex-wrap:wrap;gap:3px;padding:3px 4px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;align-items:center}"+
".lb-tb button,.lb-tb select{border:1px solid #cbd5e1;background:#fff;border-radius:6px;min-width:24px;height:24px;font-size:12px;cursor:pointer;padding:0 4px;color:#111827}"+
".lb-tb button.a{background:#1d4ed8;color:#fff;border-color:#1d4ed8}.lb-tb button:disabled{opacity:.3}"+
".lb-sw{width:17px!important;min-width:17px!important;height:17px!important;border-radius:50%!important;padding:0!important}.lb-sw.a{outline:2px solid #111827;outline-offset:1px}"+
".lb-sep{width:1px;height:16px;background:#cbd5e1;margin:0 1px}"+
".lb-body{position:relative;flex:1;min-height:100px;background:#fff;background-image:linear-gradient(#f1f5f9 1px,transparent 1px);background-size:100% 24px}"+
".lb-body svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}"+
".lb-rz{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#64748b 50%);touch-action:none;z-index:2}"+
".lb-panel.mob .lb-rz{display:none}"+
".lb-ed{position:absolute;z-index:3;min-width:40px;width:max-content;box-sizing:content-box;outline:none;white-space:pre-wrap;word-wrap:break-word;caret-color:#111827;cursor:text;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default;background:transparent}"+
".lb-ta{position:absolute;z-index:3;border:2px solid #2563eb;border-radius:4px;font:13px system-ui,sans-serif;background:#fff;resize:none;-webkit-user-select:text;user-select:text;padding:2px 4px}"+
".lb-add{display:inline-block;margin-left:5px;vertical-align:middle;border:1px solid #93c5fd;background:#eff6ff;color:#1d4ed8;border-radius:999px;font:700 11px/14px system-ui,sans-serif;padding:0 6px;cursor:pointer;-webkit-user-select:none;user-select:none}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

/* ---------- util ---------- */
function el(t,a,p){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
function cur(){return JSON.stringify({o:S.objs,n:S.nid});}
function pushUndo(j){S.undo.push(j);if(S.undo.length>200)S.undo.shift();S.redo=[];}
function snap(){pushUndo(cur());}
function restore(j){var d=JSON.parse(j);S.objs=d.o;S.nid=d.n;if(S.sel&&!find(S.sel))S.sel=null;}
function undo(){if(!S.undo.length)return;S.redo.push(cur());restore(S.undo.pop());draw();sync();}
function redo(){if(!S.redo.length)return;S.undo.push(cur());restore(S.redo.pop());draw();sync();}
function find(id){for(var i=0;i<S.objs.length;i++)if(S.objs[i].id===id)return S.objs[i];return null;}
function pt(e){var r=S.svg.getBoundingClientRect();return {x:e.clientX-r.left-S.ox,y:e.clientY-r.top-S.oy};}
/* mode luas hanya untuk laptop/PC (bukan HP / layar sentuh) */
function wideOk(){var c=false;try{c=window.matchMedia&&window.matchMedia("(pointer:coarse)").matches;}catch(e){}return !mob()&&!c;}
var cv=document.createElement("canvas").getContext("2d");
var FF="system-ui,sans-serif";
function px(o){return Math.round((o.pt||11)*4/3*10)/10;}
function fontOf(o,s){return (s.i||o.i?"italic ":"")+(s.b||o.b?"bold ":"")+px(o)+"px "+FF;}
/* tata letak teks: per kata (agar tiap kata bisa diberi warna/tebal/miring sendiri) */
var PX=3,PY=2;
function toksOf(par){var out=[];par.split(/\s+/).filter(Boolean).forEach(function(t){t.split("\u2060").forEach(function(x,k){if(x)out.push({s:x,j:k>0&&out.length>0&&t.charAt(0)!=="\u2060"||k>0});});});return out;}
function layout(o){var fs=px(o),lh=Math.round(fs*1.22),maxw=Math.max(40,o.w-2*PX),lines=[],idx=0,mw=0;
  String(o.text).split("\n").forEach(function(par){var toks=toksOf(par),ln=[],cx=0;
    toks.forEach(function(tkn){var tk=tkn.s,s=(o.ws&&o.ws[idx])||{};cv.font=fontOf(o,s);var w=cv.measureText(tk).width*(s.sup?0.7:1);cv.font=fontOf(o,{});var sp=cv.measureText(" ").width;
      if(tkn.j&&ln.length)cx-=sp;
      if(ln.length&&!tkn.j&&cx+w>maxw){lines.push(ln);ln=[];cx=0;}ln.push({i:idx,s:tk,x:cx,w:w,st:s});mw=Math.max(mw,cx+w);cx+=w+sp;idx++;});
    lines.push(ln);});
  return {lines:lines,lh:lh,fs:fs,h:lines.length*lh+2*PY,bw:Math.min(o.w,Math.ceil(mw)+2*PX)};}
function textH(o){return layout(o).h;}
function wordAt(o,p){var L=layout(o),ly=p.y-o.y-PY;if(ly<0)return -1;var li=Math.floor(ly/L.lh);if(li>=L.lines.length)return -1;var lx=p.x-o.x-PX,ws=L.lines[li];
  for(var k=0;k<ws.length;k++)if(lx>=ws[k].x-3&&lx<=ws[k].x+ws[k].w+4)return ws[k].i;return -1;}
function nWords(o){var n=0;String(o.text).split("\n").forEach(function(p){n+=toksOf(p).length;});return n;}
function bbox(o){
  if(isSeg(o))return {x:Math.min(o.x1,o.x2),y:Math.min(o.y1,o.y2),w:Math.abs(o.x2-o.x1),h:Math.abs(o.y2-o.y1)};
  if(o.t==="pen"||o.t==="hl"){var xs=o.pts.map(function(p){return p[0];}),ys=o.pts.map(function(p){return p[1];});var x=Math.min.apply(0,xs),y=Math.min.apply(0,ys);return {x:x,y:y,w:Math.max.apply(0,xs)-x,h:Math.max.apply(0,ys)-y};}
  if(o.t==="text"){var LL=layout(o);return {x:o.x,y:o.y,w:LL.bw,h:LL.h};}
  return {x:o.x,y:o.y,w:o.w,h:o.h};}
function dseg(p,a,b,c,d){var dx=c-a,dy=d-b,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p.x-a)*dx+(p.y-b)*dy)/l)):0;var X=a+t*dx,Y=b+t*dy;return Math.hypot(p.x-X,p.y-Y);}
function hlW(w){return w<=1?6:w<=2.5?11:17;}
function braceR(o){var L=Math.hypot(o.x2-o.x1,o.y2-o.y1);return Math.max(2,Math.min(9,L/4));}
function hit(o,p,tol){
  if(o.t==="erase")return false;
  if(o.t==="line")return dseg(p,o.x1,o.y1,o.x2,o.y2)<=tol+o.w/2;
  if(o.t==="brace"){var L=Math.hypot(o.x2-o.x1,o.y2-o.y1)||1,r=braceR(o)*1.5,s=o.flip?-1:1,nx=s*(o.y2-o.y1)/L*r,ny=-s*(o.x2-o.x1)/L*r;
    return Math.min(dseg(p,o.x1,o.y1,o.x2,o.y2),dseg(p,o.x1+nx,o.y1+ny,o.x2+nx,o.y2+ny))<=tol+o.w/2;}
  if(o.t==="pen"||o.t==="hl"){for(var i=1;i<o.pts.length;i++)if(dseg(p,o.pts[i-1][0],o.pts[i-1][1],o.pts[i][0],o.pts[i][1])<=tol+o.w/2)return true;return o.pts.length===1&&Math.hypot(p.x-o.pts[0][0],p.y-o.pts[0][1])<=tol+o.w;}
  var b=bbox(o);
  if(o.t==="ell"){var rx=b.w/2+tol,ry=b.h/2+tol,nx2=(p.x-b.x-b.w/2)/rx,ny2=(p.y-b.y-b.h/2)/ry;return nx2*nx2+ny2*ny2<=1;}
  return p.x>=b.x-tol&&p.x<=b.x+b.w+tol&&p.y>=b.y-tol&&p.y<=b.y+b.h+tol;}
function topAt(p){for(var i=S.objs.length-1;i>=0;i--)if(hit(S.objs[i],p,mob()?10:6))return S.objs[i];return null;}

/* ---------- gambar ---------- */
function bracePath(L){var r=Math.max(2,Math.min(9,L/4)),h=L/2;
  return "M0 0Q0 "+(-r)+" "+r+" "+(-r)+"L"+(h-r)+" "+(-r)+"Q"+h+" "+(-r)+" "+h+" "+(-2*r)+"Q"+h+" "+(-r)+" "+(h+r)+" "+(-r)+"L"+(L-r)+" "+(-r)+"Q"+L+" "+(-r)+" "+L+" 0";}
function draw(){draw0();var svg=S.svg;if(!svg||(!S.ox&&!S.oy))return;var kids=[].slice.call(svg.childNodes).slice(1),g=el("g",{transform:"translate("+S.ox+" "+S.oy+")"},svg);kids.forEach(function(n){g.appendChild(n);});}
function draw0(){
  var svg=S.svg;if(!svg)return;while(svg.firstChild)svg.removeChild(svg.firstChild);
  var defs=el("defs",{},svg);
  S.objs.forEach(function(o){
    if(S.ta&&S.ta._o===o)return;
    if(o.t==="erase"){var ch=[].slice.call(svg.childNodes).filter(function(n){return n!==defs;});if(!ch.length)return;
      var mk=el("mask",{id:"lbe"+o.id,maskUnits:"userSpaceOnUse",x:-3000,y:-3000,width:9000,height:9000},defs);
      el("rect",{x:-3000,y:-3000,width:9000,height:9000,fill:"#fff"},mk);
      var ed=o.pts.length>1?"M"+o.pts.map(function(p){return p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" L"):"M"+o.pts[0][0]+" "+o.pts[0][1]+" l0.1 0";
      el("path",{d:ed,fill:"none",stroke:"#000","stroke-width":o.w,"stroke-linecap":"round","stroke-linejoin":"round"},mk);
      var gm=el("g",{mask:"url(#lbe"+o.id+")"},svg);ch.forEach(function(n){gm.appendChild(n);});return;}
    var g=el("g",{},svg),c=o.color,dash=o.dash?"6 4":"none";
    if(o.t==="pen"||o.t==="hl"){var d="M"+o.pts.map(function(p){return p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" L");if(o.pts.length===1)d+=" l0.1 0";
      el("path",{d:d,fill:"none",stroke:c,"stroke-width":o.w,"stroke-linecap":"round","stroke-linejoin":"round",opacity:o.t==="hl"?0.35:1},g);}
    else if(o.t==="line"){
      var hs=Math.round(5+o.w*2.5);   /* kepala panah ikut tebal garis: tipis 7, sedang 10, tebal 15 */
      var m=el("marker",{id:"lbm"+o.id,markerWidth:hs,markerHeight:hs,refX:hs,refY:hs/2,orient:"auto",markerUnits:"userSpaceOnUse"},defs);el("path",{d:"M0 0L"+hs+" "+hs/2+"L0 "+hs+"z",fill:c},m);
      el("line",{x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,stroke:c,"stroke-width":o.w,"stroke-linecap":"round","stroke-dasharray":dash,"marker-end":o.arrow?"url(#lbm"+o.id+")":""},g);}
    else if(o.t==="brace"){var L=Math.hypot(o.x2-o.x1,o.y2-o.y1),ang=Math.atan2(o.y2-o.y1,o.x2-o.x1)*180/Math.PI;
      el("path",{d:bracePath(L),fill:"none",stroke:c,"stroke-width":o.w,"stroke-linecap":"round","stroke-linejoin":"round",transform:"translate("+o.x1+" "+o.y1+") rotate("+ang+") scale(1 "+(o.flip?-1:1)+")"},g);}
    else if(o.t==="rect")el("rect",{x:o.x,y:o.y,width:o.w,height:o.h,fill:"none",stroke:c,"stroke-width":o.w2||0.8,"stroke-dasharray":dash,rx:3},g);
    else if(o.t==="ell")el("ellipse",{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2,fill:"none",stroke:c,"stroke-width":o.w2||0.8,"stroke-dasharray":dash},g);
    else if(o.t==="text"){var L2=layout(o);
      if(o.box)el("rect",{x:o.x,y:o.y,width:L2.bw,height:L2.h,fill:"#f8fafc",stroke:"#cbd5e1","stroke-width":0.7,rx:3},g);
      L2.lines.forEach(function(ln,li){var by=o.y+PY+(li+1)*L2.lh-Math.round(L2.lh*0.25);
        ln.forEach(function(w){
          if(o.liveW===w.i)el("rect",{x:o.x+PX+w.x-2,y:o.y+PY+li*L2.lh,width:w.w+4,height:L2.lh,fill:"#facc15",opacity:0.9,rx:3},g);
          else if(o.liveA>=0&&w.i>=o.liveA&&w.i<=o.liveB)el("rect",{x:o.x+PX+w.x-1,y:o.y+PY+li*L2.lh+1,width:w.w+2,height:L2.lh-2,fill:"#fef9c3",opacity:0.85,rx:2},g);
          if(w.st.h)el("rect",{x:o.x+PX+w.x-1,y:o.y+PY+li*L2.lh+1,width:w.w+2,height:L2.lh-2,fill:w.st.h,opacity:0.4,rx:2},g);
          var tc=w.st.c||c;
          if(w.st.u)el("line",{x1:o.x+PX+w.x,x2:o.x+PX+w.x+w.w,y1:by+2,y2:by+2,stroke:tc,"stroke-width":0.8},g);
          var t=el("text",{x:o.x+PX+w.x,y:w.st.sup?by-L2.fs*0.35:by,fill:tc,"font-size":w.st.sup?L2.fs*0.7:L2.fs,"font-family":FF,"font-weight":(w.st.b||o.b)?"bold":"normal","font-style":(w.st.i||o.i)?"italic":"normal"},g);t.textContent=w.s;t.style.userSelect="none";});});}
  });
  if(S.tool==="era"&&S.cur){var er=Math.round(S.ept*4/3)/2;el("circle",{cx:S.cur.x,cy:S.cur.y,r:er,fill:"rgba(148,163,184,.25)",stroke:"#64748b","stroke-width":1},svg);}
  var s=find(S.sel);if(s){var b=bbox(s),pad=4,hr=mob()?10:7;
    if(isSeg(s)){[[s.x1,s.y1],[s.x2,s.y2]].forEach(function(h){el("circle",{cx:h[0],cy:h[1],r:hr,fill:"#fff",stroke:"#2563eb","stroke-width":2},svg);});}
    else{el("rect",{x:b.x-pad,y:b.y-pad,width:b.w+pad*2,height:b.h+pad*2,fill:"none",stroke:"#2563eb","stroke-width":1,"stroke-dasharray":"4 3"},svg);
      if(s.t==="rect"||s.t==="ell"||s.t==="text")el("rect",{x:b.x+b.w-5,y:b.y+b.h-5,width:mob()?15:10,height:mob()?15:10,fill:"#fff",stroke:"#2563eb","stroke-width":2},svg);
}
  }
}
function hdl(p){var s=find(S.sel);if(!s)return null;var r=mob()?15:10;
  if(isSeg(s)){if(Math.hypot(p.x-s.x1,p.y-s.y1)<=r)return "p1";if(Math.hypot(p.x-s.x2,p.y-s.y2)<=r)return "p2";return null;}
  var b=bbox(s);
  if(s.t==="rect"||s.t==="ell"||s.t==="text"){if(Math.abs(p.x-(b.x+b.w))<=r&&Math.abs(p.y-(b.y+b.h))<=r)return "br";}return null;}

/* ---------- interaksi papan ---------- */
function down(e){
  if(S.ta)commitText();
  var p=pt(e);S.svg.setPointerCapture&&S.svg.setPointerCapture(e.pointerId);e.preventDefault();
  var t=S.tool,pre0=JSON.stringify({o:S.objs,n:S.nid});
  if(t==="pen"||t==="hl"||t==="era"){S.cur=(t==="era")?p:null;var o={id:S.nid++,t:t==="era"?"erase":t,color:S.color,w:t==="hl"?hlW(S.w):t==="era"?Math.round(S.ept*4/3):S.w,pts:[[p.x,p.y]]};S.objs.push(o);S.drag={k:"draw",o:o,pre:pre0};draw();return;}
  if(t==="line"||t==="brace"||t==="arrow"){var l={id:S.nid++,t:t==="arrow"?"line":t,color:S.color,w:S.w,x1:p.x,y1:p.y,x2:p.x,y2:p.y,dash:0,arrow:t==="arrow"?1:0,flip:0};S.objs.push(l);S.drag={k:"new",o:l,pre:pre0};S.sel=l.id;draw();return;}
  if(t==="rect"||t==="ell"){var r={id:S.nid++,t:t,color:S.color,w2:S.w,x:p.x,y:p.y,w:1,h:1,dash:0,ox:p.x,oy:p.y};S.objs.push(r);S.drag={k:"newshape",o:r,pre:pre0};S.sel=r.id;draw();return;}
  if(t==="text"){var h0=topAt(p);if(h0&&h0.t==="text")t="sel";else{S.sel=null;openText(p);return;}}
  var h=hdl(p);
  if(h){S.drag={k:"h",h:h,o:find(S.sel),pre:pre0,moved:false};return;}
  var o2=topAt(p);
  S.sel=o2?o2.id:null;draw();sync();
  if(o2)S.drag={k:"move",o:o2,last:p,start:p,pre:pre0,moved:false};
}
function applyCursor(p){if(!S.svg)return;var t=S.tool,c="default";
  if(t==="pen"||t==="hl"||t==="line"||t==="brace"||t==="arrow"||t==="rect"||t==="ell")c="crosshair";
  else if(t==="era")c=S.cur?"none":"crosshair";
  else{ /* sel & text: I-beam hanya tepat di atas kata; ruang kosong kotak/objek = tanda geser */
    var o=p?topAt(p):null;
    if(o){c=(o.t==="text"&&wordAt(o,p)>=0)?"text":"move";}
    else c=(t==="text")?"crosshair":"default";}
  S.svg.style.cursor=c;}
function move(e){var d=S.drag;if(!d){var p0=pt(e);applyCursor(p0);if(S.tool==="era"){S.cur=p0;draw();S.svg.style.cursor="none";}return;}var p=pt(e);e.preventDefault();if(S.tool==="era")S.cur=p;
  if(d.k==="draw"){d.o.pts.push([p.x,p.y]);draw();}
  else if(d.k==="new"){d.o.x2=p.x;d.o.y2=p.y;draw();}
  else if(d.k==="newshape"){var o=d.o;o.x=Math.min(o.ox,p.x);o.y=Math.min(o.oy,p.y);o.w=Math.abs(p.x-o.ox);o.h=Math.abs(p.y-o.oy);draw();}
  else if(d.k==="move"){var dx=p.x-d.last.x,dy=p.y-d.last.y;d.last=p;d.moved=true;shift(d.o,dx,dy);draw();}
  else if(d.k==="h"){d.moved=true;var o3=d.o;
    if(d.h==="p1"){o3.x1=p.x;o3.y1=p.y;}else if(d.h==="p2"){o3.x2=p.x;o3.y2=p.y;}
    else{var b=bbox(o3);o3.w=Math.max(24,p.x-b.x);if(o3.t!=="text")o3.h=Math.max(24,p.y-b.y);}
    draw();}
}
function shift(o,dx,dy){if(isSeg(o)){o.x1+=dx;o.x2+=dx;o.y1+=dy;o.y2+=dy;}else if(o.pts)o.pts.forEach(function(q){q[0]+=dx;q[1]+=dy;});else{o.x+=dx;o.y+=dy;}}
/* klik/ketuk 2x pada kotak teks = mode edit (mouse & sentuhan) */
function dtap(o,e){var now=Date.now(),p=pt(e),L=S.lt;
  if(L&&L.id===o.id&&now-L.t<450&&Math.hypot(p.x-L.x,p.y-L.y)<18){S.lt=null;S.sel=o.id;S.drag=null;editText(o);sync();return true;}
  S.lt={id:o.id,t:now,x:p.x,y:p.y};return false;}
function up(e){var d=S.drag;if(!d)return;S.drag=null;
  var keep=true;
  if(d.k==="move"&&!d.moved&&d.start&&d.o.t==="text"){if(dtap(d.o,e))return;draw();sync();return;}
  if(d.k==="new"&&Math.hypot(d.o.x2-d.o.x1,d.o.y2-d.o.y1)<6){S.objs=S.objs.filter(function(o){return o!==d.o;});S.sel=null;keep=false;}
  if(d.k==="newshape"&&(d.o.w<8||d.o.h<8)){S.objs=S.objs.filter(function(o){return o!==d.o;});S.sel=null;keep=false;}
  if(d.k==="newshape"&&keep){delete d.o.ox;delete d.o.oy;}
  if(keep&&(d.k==="draw"||d.k==="new"||d.k==="newshape"||((d.k==="move"||d.k==="h")&&d.moved)))pushUndo(d.pre);
  if(d.k==="new"||d.k==="newshape"){S.tool="sel";}
  if(e&&e.pointerType&&e.pointerType!=="mouse")S.cur=null;
  draw();sync();}

/* ---------- teks ---------- */
function hexA(c,a){var m=/^#?([0-9a-f]{6})$/i.exec(c||"");if(!m)return c;var n=parseInt(m[1],16);return "rgba("+(n>>16&255)+","+(n>>8&255)+","+(n&255)+","+a+")";}
function rgb2hex(c){var m=/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c||"");if(!m)return null;if(m[4]!==undefined&&parseFloat(m[4])===0)return null;return "#"+[1,2,3].map(function(k){return ("0"+(+m[k]).toString(16)).slice(-2);}).join("");}
/* isi editor dari teks + gaya per kata (tampilan sama dengan hasil akhir) */
function fillEditor(ed,o){
  var text=o?String(o.text):"",ws=(o&&o.ws)||{},idx=0,re=/⁠|\s+|[^\s⁠]+/g,m,html="";
  function esc2(x){return x.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
  while((m=re.exec(text))){var t=m[0];
    if(t==="⁠")continue;
    if(/^\s+$/.test(t)){html+=esc2(t).replace(/\n/g,"<br>");continue;}
    var st=ws[idx]||{},css="";idx++;
    if(st.c)css+="color:"+st.c+";";if(st.b)css+="font-weight:bold;";if(st.i)css+="font-style:italic;";if(st.u)css+="text-decoration:underline;";
    if(st.h)css+="background-color:"+hexA(st.h,0.4)+";";if(st.sup)css+="vertical-align:super;font-size:70%;";
    html+=css?'<span style="'+css+'">'+esc2(t)+"</span>":esc2(t);}
  ed.innerHTML=html;}
/* baca editor -> {text, ws} (gaya per huruf; perubahan gaya di tengah kata dipecah dengan penyambung) */
function readEditor(ed,base){
  var segs=[];
  (function walk(nd){
    if(nd.nodeType===3){var pe=nd.parentNode,cs=getComputedStyle(pe),st={};
      var col=rgb2hex(cs.color);if(col&&col.toLowerCase()!==String(base.color).toLowerCase())st.c=col;
      if((parseInt(cs.fontWeight,10)>=600)&&!base.b)st.b=1;if(cs.fontStyle==="italic"&&!base.i)st.i=1;
      if(/underline/.test(cs.textDecorationLine||cs.textDecoration||""))st.u=1;
      var bg=rgb2hex(cs.backgroundColor);if(bg&&pe!==ed)st.h=bg;
      if(/super/.test(cs.verticalAlign))st.sup=1;
      segs.push({t:nd.nodeValue,st:st});return;}
    if(nd.nodeType!==1)return;var tg=nd.tagName.toLowerCase();
    if(tg==="br"){segs.push({t:"\n",st:{}});return;}
    if((tg==="div"||tg==="p")&&nd!==ed&&segs.length&&!/\n$/.test(segs[segs.length-1].t))segs.push({t:"\n",st:{}});
    for(var k=0;k<nd.childNodes.length;k++)walk(nd.childNodes[k]);
  })(ed);
  return tokenize(segs);}
function openText(p,o){
  var ed=document.createElement("div");ed.className="lb-ed";ed.contentEditable="true";ed.spellcheck=false;
  var pt_=o?(o.pt||11):S.pt,fs=Math.round(pt_*4/3*10)/10,lh=Math.round(fs*1.22),base={color:o?o.color:S.color,b:o?o.b:0,i:o?o.i:0};
  ed.style.left=((o?o.x:p.x)+S.ox)+"px";ed.style.top=((o?o.y:p.y)+S.oy)+"px";
  ed.style.font=(base.i?"italic ":"")+(base.b?"bold ":"")+fs+"px "+FF;ed.style.lineHeight=lh+"px";ed.style.padding=PY+"px "+PX+"px";ed.style.color=base.color;
  var maxW=Math.max(120,(S.svg.clientWidth||320)-(o?o.x:p.x)-S.ox-6);if(o)maxW=Math.max(maxW,o.w);
  ed.style.maxWidth=maxW+"px";
  if(o&&o.box){ed.style.background="#f8fafc";ed.style.boxShadow="inset 0 0 0 0.7px #cbd5e1";ed.style.borderRadius="3px";}
  fillEditor(ed,o);
  S.svg.parentNode.appendChild(ed);S.ta=ed;ed._o=o||null;ed._p=p;ed._base=base;ed._pt=pt_;draw();ed.focus();
  try{var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);var sl=window.getSelection();sl.removeAllRanges();sl.addRange(r);}catch(e){}
  try{document.execCommand("styleWithCSS",false,true);}catch(e){}
  ed.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape"){ed._cancel=1;ed.blur();}
    else if(e.key==="Enter"){e.preventDefault();document.execCommand("insertLineBreak");}});
  ed.addEventListener("paste",function(e){e.preventDefault();var t=(e.clipboardData&&e.clipboardData.getData("text/plain"))||"";if(t)document.execCommand("insertText",false,t);});
  ed.addEventListener("blur",function(){setTimeout(function(){if(S.ta!==ed)return;var ae=document.activeElement;if(ae&&S.panel&&S.panel.querySelector("#lb-tb").contains(ae))return;commitText();},0);});
}
function editText(o){openText(null,o);}
function commitText(){var ed=S.ta;if(!ed)return;S.ta=null;var o=ed._o,rich=readEditor(ed,ed._base),w=Math.max(40,Math.ceil(ed.getBoundingClientRect().width)||40);
  if(ed.parentNode)ed.parentNode.removeChild(ed);
  if(ed._cancel||(!rich.text&&!o)){draw();return;}
  if(o){if(rich.text===o.text&&JSON.stringify(rich.ws)===JSON.stringify(o.ws||{})&&(ed._pt||o.pt)===o.pt&&w===o.w){draw();sync();return;}
    snap();o.w=w;o.pt=ed._pt||o.pt;if(!rich.text)S.objs=S.objs.filter(function(x){return x!==o;});else{o.text=rich.text;o.ws=rich.ws;}S.sel=rich.text?o.id:null;}
  else{snap();var n={id:S.nid++,t:"text",color:S.color,x:ed._p.x,y:ed._p.y,w:w,text:rich.text,pt:ed._pt||S.pt,ws:rich.ws};S.objs.push(n);S.sel=n.id;}
  S.tool="text";draw();sync();}

/* ---------- aksi ---------- */
function rot90(o){var cx=(o.x1+o.x2)/2,cy=(o.y1+o.y2)/2;[["x1","y1"],["x2","y2"]].forEach(function(k){var dx=o[k[0]]-cx,dy=o[k[1]]-cy;o[k[0]]=cx-dy;o[k[1]]=cy+dx;});}
function act(a){var s=find(S.sel);
  if(a==="undo")return undo();if(a==="redo")return redo();
  if(a==="clear"){if(!S.objs.length)return;if(!confirm("Hapus SEMUA isi papan? (masih bisa di-undo)"))return;snap();S.objs=[];S.sel=null;draw();sync();return;}
  if(a==="tutor"){if(window.LuminaTeach)LuminaTeach.toggle();sync();return;}
  if(a==="close"){S.open=false;render();return;}
  if(a==="min"){S.min=!S.min;render();return;}
  if(a==="mode")return setMode(S.mode==="box"?"draw":S.mode==="draw"?"click":"box");
  if(a==="bold"||a==="ital")return textStyle(a==="bold"?"b":"i");
  if(a==="hlw")return hlWords();
  if(!s)return;
  if(a==="del"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.sel=null;}
  else if(a==="dup"){snap();var c=JSON.parse(JSON.stringify(s));c.id=S.nid++;shift(c,14,14);S.objs.push(c);S.sel=c.id;}
  else if(a==="front"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.objs.push(s);}
  else if(a==="back"){snap();S.objs=S.objs.filter(function(o){return o!==s;});S.objs.unshift(s);}
  else if(a==="dash"){snap();s.dash=s.dash?0:1;}
  else if(a==="arrow"&&s.t==="line"){snap();s.arrow=s.arrow?0:1;}
  else if(a==="rot"&&isSeg(s)){snap();rot90(s);}
  else if(a==="flip"&&s.t==="brace"){snap();s.flip=s.flip?0:1;}
  draw();sync();}
function edCmd(cmd,val){var ed=S.ta;if(!ed)return;ed.focus();try{document.execCommand("styleWithCSS",false,true);document.execCommand(cmd,false,val);}catch(e){}}
function textStyle(k){
  if(S.ta){edCmd(k==="b"?"bold":"italic");return;}
  var s=find(S.sel);if(!s||s.t!=="text")return;snap();s[k]=s[k]?0:1;draw();sync();}
function selHasHl(){try{var sl=window.getSelection();if(!sl.rangeCount)return false;var n=sl.anchorNode;n=n&&n.nodeType===3?n.parentNode:n;
    while(n&&n!==S.ta){var bg=getComputedStyle(n).backgroundColor;if(rgb2hex(bg))return true;n=n.parentNode;}}catch(e){}return false;}
function hlWords(){if(!S.ta)return;var c=(S.color==="#111827")?"#facc15":S.color;
  edCmd("hiliteColor",selHasHl()?"transparent":hexA(c,0.4));}
function setColor(c){S.color=c;
  if(S.ta){edCmd("foreColor",c);sync();return;}
  var s=find(S.sel);if(s){snap();s.color=c;
    if(s.t==="text"&&s.ws){for(var k in s.ws)if(s.ws[k]&&s.ws[k].c)delete s.ws[k].c;}draw();}
  sync();}
function setW(v){S.w=v;var s=find(S.sel);if(s&&s.t!=="text"){snap();if(s.t==="rect"||s.t==="ell")s.w2=v;else if(s.t==="hl")s.w=hlW(v);else s.w=v;draw();}}
function setPt(v){if(S.tool==="era"){S.ept=v;draw();return;}
  if(S.ta){var ed=S.ta,fs=Math.round(v*4/3*10)/10;ed._pt=v;if(!ed._o)S.pt=v;ed.style.fontSize=fs+"px";ed.style.lineHeight=Math.round(fs*1.22)+"px";ed.focus();return;}
  S.pt=v;var s=find(S.sel);if(s&&s.t==="text"){snap();s.pt=v;draw();}}

/* ---------- + (masukkan ke papan) ---------- */
function toBoard(src){var rich=(src&&typeof src==='object')?src:null;var text=String(rich?rich.text:src||"").replace(/\s+\n/g,"\n").replace(/[ \t]+/g," ").trim();if(!text)return;
  if(!S.open)S.tool="text";S.open=true;S.min=false;render();
  var W=S.svg.clientWidth||320,w=Math.max(120,Math.min(W-24,mob()?W-24:320));
  var o={id:S.nid++,t:"text",color:"#111827",x:12,y:S.push.y,w:w,text:text,pt:11,ws:rich?rich.ws:{},box:1};
  var h=textH(o),H=S.svg.clientHeight||300;if(o.y+h>H-10)o.y=12+((S.objs.length*14)%Math.max(20,H/3));
  snap();S.objs.push(o);S.push.y=o.y+h+10;if(S.push.y>H-30)S.push.y=12;S.sel=o.id;draw();sync();}
/* ---------- transcript Listening: "+" memasukkan naskah ke papan; saat audio TTS diputar, kata yang dibaca disorot ---------- */
function trObj(key){for(var i=0;i<S.objs.length;i++)if(S.objs[i].tag===key)return S.objs[i];return null;}
function addTranscript(key,segs){
  var old=trObj(key);if(old){S.open=true;S.min=false;render();S.sel=old.id;draw();sync();return;}
  var lines=[],map=[],idx=0,ws={};
  segs.forEach(function(sg){var txt=String(sg.text||""),re=/\S+/g,m,starts=[],words=[];while((m=re.exec(txt))){starts.push(m.index);words.push(m[0]);}
    if(!words.length)return;
    var lab=sg.label?sg.label+":":"",a=idx;if(lab){ws[idx]={b:1};idx++;}
    map.push({wA:a,w0:idx,n:words.length,starts:starts});idx+=words.length;
    lines.push((lab?lab+" ":"")+words.join(" "));});
  if(!lines.length)return;
  toBoard({text:lines.join("\n"),ws:ws});
  var o=find(S.sel);if(!o)return;o.tag=key;o.map=map;o.liveA=o.liveB=o.liveW=-1;
  var W=S.svg.clientWidth||320;o.w=Math.max(160,Math.min(W-24,mob()?W-24:460));draw();sync();}
function trProg(key,k,ci){
  var o=trObj(key);if(!o||!o.map)return;var m=o.map[k];
  if(!m){if(o.liveA===-1&&o.liveW===-1)return;o.liveA=o.liveB=o.liveW=-1;}
  else{o.liveA=m.w0;o.liveB=m.w0+m.n-1;o.liveW=-1;
    if(ci>=0){var j=0;for(var q=0;q<m.starts.length;q++)if(m.starts[q]<=ci)j=q;o.liveW=m.w0+j;}}
  if(S.open&&!S.min)draw();}
function trEnd(key){trProg(key,-1,-1);}
/* tombol "+" di kotak audio (hanya akun yang boleh memakai papan). Halaman menyediakan window.LuminaTrOf(kotak) -> {key,segs:[{label,text}]} */
function attachTr(){
  if(!allowed()||!inExam()||typeof window.LuminaTrOf!=="function")return;
  [].slice.call(document.querySelectorAll(".audio-box .row, .audio")).forEach(function(c){
    if(c.dataset.lbTr||c.closest("#lb-panel"))return;c.dataset.lbTr="1";
    var b=document.createElement("span");b.className="lb-add";b.textContent="+";b.title="Masukkan transcript ke papan";b.setAttribute("role","button");
    b.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();var d=null;try{d=window.LuminaTrOf(c);}catch(x){}if(d&&d.segs&&d.segs.length)addTranscript(d.key,d.segs);else alert("Transcript tidak tersedia untuk audio ini.");});
    b.addEventListener("pointerdown",function(e){e.stopPropagation();});
    c.appendChild(b);});}
/* ambil teks soal BESERTA formatnya (tebal, miring, garis bawah, (A)(B) superskrip pada Error Analysis) */
function richOf(n){
  var segs=[];
  (function walk(nd,st){
    if(nd.nodeType===3){segs.push({t:nd.nodeValue,st:st});return;}
    if(nd.nodeType!==1)return;
    var tg=nd.tagName.toLowerCase();
    if(nd.classList&&(nd.classList.contains("lb-add")||nd.classList.contains("ln"))||/^(button|audio|script|style)$/.test(tg))return;
    if(tg==="br"){segs.push({t:"\n",st:st});return;}
    var ns={b:st.b,i:st.i,u:st.u,sup:st.sup};
    if(tg==="strong"||tg==="b")ns.b=1;if(tg==="em"||tg==="i")ns.i=1;if(tg==="u")ns.u=1;if(tg==="sup")ns.sup=1;
    if(nd.classList&&nd.classList.contains("n"))ns.b=1;
    for(var k=0;k<nd.childNodes.length;k++)walk(nd.childNodes[k],ns);
  })(n,{});
  return tokenize(segs);}
function tokenize(segs){
  var toks=[],cur=null,gap=false,nl=false,text="",ws={},idx=0;
  function same(a,b){return !!a.b===!!b.b&&!!a.i===!!b.i&&!!a.u===!!b.u&&!!a.sup===!!b.sup&&(a.c||"")===(b.c||"")&&(a.h||"")===(b.h||"");}
  function flush(){if(!cur)return;toks.push(cur);cur=null;}
  segs.forEach(function(sg){for(var k=0;k<sg.t.length;k++){var ch=sg.t.charAt(k);
    if(ch==="\n"){flush();nl=true;gap=false;continue;}
    if(/\s/.test(ch)){flush();gap=true;continue;}
    if(cur&&!same(cur.st,sg.st)){flush();cur={s:"",st:sg.st,j:1,nl:0,gap:0};}
    if(!cur){cur={s:"",st:sg.st,j:(!gap&&!nl&&toks.length>0)?1:0,nl:nl,gap:gap};gap=false;nl=false;}
    cur.s+=ch;}});
  flush();
  toks.forEach(function(t,i){if(i>0)text+=t.nl?"\n":(t.j?"\u2060":" ");text+=t.s;var f={};if(t.st.b)f.b=1;if(t.st.i)f.i=1;if(t.st.u)f.u=1;if(t.st.sup)f.sup=1;if(t.st.c)f.c=t.st.c;if(t.st.h)f.h=t.st.h;if(f.b||f.i||f.u||f.sup||f.c||f.h)ws[idx]=f;idx++;});
  return {text:text,ws:ws};}
/* hanya TEKS SOAL pada soal Structure (bukan opsi A–D, bukan Reading/Listening) */
function attach(){
  attachTr();
  if(!allowed()||!inExam())return;
  var isSwo=function(n){var qq=n.closest(".question");if(qq){var m=qq.querySelector(".q-meta");return !!m&&/structure/i.test(m.textContent);}
    return document.body.dataset.lbSec==="swo";};
  [].slice.call(document.querySelectorAll(".q .t, .q-text")).filter(isSwo).forEach(function(n){
    if(n.dataset.lbDone||n.closest("#lb-panel"))return;
    n.dataset.lbDone="1";
    var b=document.createElement("span");b.className="lb-add";b.textContent="+";b.title="Masukkan soal ke papan";b.setAttribute("role","button");
    b.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();toBoard(richOf(n));});
    b.addEventListener("pointerdown",function(e){e.stopPropagation();});
    n.appendChild(b);
  });
}

/* ---------- panel ---------- */
var TOOLS=[["sel","✋","Pilih / geser"],["pen","✏️","Pena"],["hl","🖍️","Stabilo"],["era","🧼","Penghapus (bulat, ukuran pt di samping)"],["line","╱","Garis (tarik ujungnya)"],["arrow","➝","Panah (tarik ujungnya, kepala kecil solid)"],["brace","{","Kurung kurawal (tarik ujungnya)"],["rect","▭","Kotak"],["ell","◯","Lingkaran"],["text","T","Ketik teks"]];
function build(){
  var b=document.createElement("button");b.className="lb-btn";b.type="button";b.id="lb-btn";b.textContent="✏️ Papan";b.style.display="none";b.onclick=function(){S.open=!S.open;S.min=false;if(S.open)S.tool="text";render();};document.body.appendChild(b);S.btn=b;
  var p=document.createElement("div");p.className="lb-panel";p.id="lb-panel";
  p.innerHTML='<div class="lb-hd" id="lb-hd"><button data-a="mode" id="lb-mode" class="lb-modeb">▣ Kotak</button>'+(isHost()?'<button data-a="tutor" id="lb-tutor" class="lb-tutb" title="Mode Tutor: timer berhenti & soal tampil urut sama untuk kelas Anda">Tutor</button><i id="lb-led" class="lb-led" title="Merah = mode mati, hijau = mode aktif"></i><label class="lb-kio" id="lb-kio" style="display:none" title="Ikat layar mahasiswa"><input type="checkbox" id="lb-follow">Kiosk</label>':"")+'<span class="lb-ttl">Papan</span><button data-a="min" title="Kecilkan">▁</button><button data-a="close" title="Tutup">✕</button></div>'+
   '<div class="lb-tb" id="lb-tb"></div><div class="lb-body" id="lb-body"><svg id="lb-svg"></svg><div class="lb-rz" id="lb-rz"></div></div>';
  document.body.appendChild(p);S.panel=p;var fcb=p.querySelector("#lb-follow");if(fcb)fcb.addEventListener("change",function(){if(window.LuminaTeach)LuminaTeach.setFollow(fcb.checked);});S.svg=p.querySelector("#lb-svg");
  p.style.left="10px";p.style.top="60px";p.style.width="370px";p.style.height="400px";
  var tb=p.querySelector("#lb-tb"),h="";
  TOOLS.forEach(function(t){h+='<button data-t="'+t[0]+'" title="'+t[2]+'">'+t[1]+'</button>';});
  h+='<span class="lb-sep"></span>';COLORS.forEach(function(c){h+='<button class="lb-sw" data-c="'+c+'" style="background:'+c+'"></button>';});
  h+='<select id="lb-w" title="Tebal garis"><option value="0.8" selected>tipis</option><option value="2">sedang</option><option value="4">tebal</option></select>'+
   '<span class="lb-sep"></span><button data-a="bold" title="Tebal: teks yang dipilih saat mengedit (klik 2x kotak), atau seluruh kotak"><b>B</b></button><button data-a="ital" title="Miring"><i>I</i></button><button data-a="hlw" title="Stabilo teks yang dipilih (saat mengedit)">🖍</button>'+
   '<select id="lb-pt" title="Ukuran teks (pt)">'+[8,9,10,11,12,13,14].map(function(n){return '<option value="'+n+'"'+(n===11?' selected':'')+'>'+n+'</option>';}).join("")+'</select>'+
   '<span class="lb-sep"></span><button data-a="undo" title="Undo">↶</button><button data-a="redo" title="Redo">↷</button><span class="lb-sep"></span>'+
   '<button data-a="rot" title="Putar 90° (garis / kurawal)">⟳</button><button data-a="flip" title="Balik sisi kurawal">⇅</button><button data-a="dup" title="Gandakan">⧉</button><button data-a="front" title="Ke depan">⬆</button><button data-a="back" title="Ke belakang">⬇</button><button data-a="dash" title="Putus-putus">┅</button><button data-a="arrow" title="Tambah/hapus kepala panah pada garis terpilih">⇾</button><button data-a="del" title="Hapus yang dipilih">🗑</button><button data-a="clear" title="Kosongkan papan">🧹</button>';
  tb.innerHTML=h;
  var keep=function(e){if(S.ta&&e.target.closest&&e.target.closest("#lb-tb button,#lb-hd button"))e.preventDefault();};
  p.addEventListener("mousedown",keep);p.addEventListener("pointerdown",function(e){if(S.ta&&e.target.closest&&e.target.closest("#lb-tb button"))e.preventDefault();});
  p.addEventListener("click",function(e){var x=e.target.closest("button");if(!x)return;
    if(S.ta&&!(x.dataset.c||/^(bold|ital|hlw)$/.test(x.dataset.a||"")))commitText();
    if(x.dataset.t){S.tool=x.dataset.t;if(S.tool!=="sel"&&S.tool!=="text"){S.sel=null;}draw();sync();}
    else if(x.dataset.c)setColor(x.dataset.c);else if(x.dataset.a)act(x.dataset.a);});
  p.querySelector("#lb-w").addEventListener("change",function(e){setW(+e.target.value);});
  p.querySelector("#lb-pt").addEventListener("change",function(e){setPt(+e.target.value);});
  S.svg.addEventListener("pointerdown",down);S.svg.addEventListener("pointermove",move);S.svg.addEventListener("pointerup",up);S.svg.addEventListener("pointercancel",up);S.svg.addEventListener("pointerleave",function(){if(S.cur&&!S.drag){S.cur=null;draw();}});
  var hd=p.querySelector("#lb-hd"),dr=null;
  hd.addEventListener("pointerdown",function(e){if(e.target.closest("button,label,input")||mob())return;dr={x:e.clientX-p.offsetLeft,y:e.clientY-p.offsetTop};hd.setPointerCapture(e.pointerId);});
  hd.addEventListener("pointermove",function(e){if(!dr)return;p.style.left=Math.max(0,Math.min(window.innerWidth-80,e.clientX-dr.x))+"px";p.style.top=Math.max(0,Math.min(window.innerHeight-40,e.clientY-dr.y))+"px";});
  hd.addEventListener("pointerup",function(){dr=null;});
  var rz=p.querySelector("#lb-rz"),rs=null;
  rz.addEventListener("pointerdown",function(e){rs={x:e.clientX,y:e.clientY,w:p.offsetWidth,h:p.offsetHeight};rz.setPointerCapture(e.pointerId);e.stopPropagation();});
  rz.addEventListener("pointermove",function(e){if(!rs)return;p.style.width=Math.max(260,rs.w+e.clientX-rs.x)+"px";p.style.height=Math.max(200,rs.h+e.clientY-rs.y)+"px";draw();});
  rz.addEventListener("pointerup",function(){rs=null;});
  window.addEventListener("resize",render);
}
function sync(){var p=S.panel;if(!p)return;
  [].forEach.call(p.querySelectorAll("[data-t]"),function(b){b.classList.toggle("a",b.dataset.t===S.tool);});
  [].forEach.call(p.querySelectorAll("[data-c]"),function(b){b.classList.toggle("a",b.dataset.c===S.color);});
  applyCursor(null);
  var ws_=p.querySelector("#lb-w");if(ws_&&ws_.value!==String(S.w))ws_.value=String(S.w);
  var s=find(S.sel),isT=s&&s.t==="text";
  [].forEach.call(p.querySelectorAll("[data-a]"),function(b){var a=b.dataset.a;
    if(a==="undo")b.disabled=!S.undo.length;else if(a==="redo")b.disabled=!S.redo.length;
    else if(a==="dup"||a==="front"||a==="back"||a==="del")b.disabled=!s;
    else if(a==="dash")b.disabled=!s||!(s.t==="line"||s.t==="rect"||s.t==="ell");
    else if(a==="arrow")b.disabled=!s||s.t!=="line";
    else if(a==="rot")b.disabled=!s||!isSeg(s);
    else if(a==="flip")b.disabled=!s||s.t!=="brace";
    else if(a==="bold"||a==="ital")b.disabled=!(isT||S.ta);
    else if(a==="hlw")b.disabled=!S.ta;});
  var fl=p.querySelector("#lb-kio");if(fl){var show=!!(window.LuminaTeach&&LuminaTeach.mine());fl.style.display=show?"inline-flex":"none";var cb=fl.querySelector("input");if(cb&&!show)cb.checked=false;}
  var tbn=p.querySelector("#lb-tutor"),led=p.querySelector("#lb-led"),tOn=!!(window.LuminaTeach&&LuminaTeach.on());if(tbn)tbn.classList.toggle("on",tOn);if(led)led.classList.toggle("on",tOn);
  var mb=p.querySelector("#lb-mode");if(mb){mb.style.display=wideOk()?"":"none";mb.className="lb-modeb"+(S.mode==="draw"?" w":S.mode==="click"?" c":"");
    mb.textContent=S.mode==="box"?"▣ Kotak":S.mode==="draw"?"⛶ Luas · Coret":"👆 Luas · Klik halaman";
    mb.title=S.mode==="box"?"Mode Kotak. Klik untuk Mode Luas (coret di seluruh halaman)":S.mode==="draw"?"Mode Luas: bisa mencoret di seluruh halaman. Klik untuk beralih ke Klik halaman":"Mode Klik halaman: tombol & jawaban bisa diklik. Klik untuk kembali ke Kotak";}
  var pt_=p.querySelector("#lb-pt");if(pt_){var era=S.tool==="era",want=era?"e":"t";
    if(pt_.dataset.m!==want){pt_.dataset.m=want;var L=era?[6,8,10,12,14,18,24,32,40]:[8,9,10,11,12,13,14];pt_.innerHTML=L.map(function(n){return '<option value="'+n+'">'+n+'</option>';}).join("");}
    pt_.title=era?"Ukuran penghapus (pt)":"Ukuran teks (pt)";pt_.value=String(era?S.ept:(isT?(s.pt||11):S.pt));}}
function setMode(m){
  if(S.mode===m)return;if(m!=="box"&&!wideOk())return;
  if(S.ta)commitText();
  if(S.mode==="box"&&m!=="box"){ /* masuk mode luas: papan tetap di tempat yang sama secara visual */
    if(S.min){S.min=false;render();}
    var r=S.panel.querySelector("#lb-body").getBoundingClientRect();S.ox=Math.round(r.left);S.oy=Math.round(r.top);}
  if(m==="box"){S.ox=0;S.oy=0;}
  S.mode=m;render();}
function render(){
  if(!S.panel)return;var ok=allowed()&&inExam();
  S.btn.style.display=ok&&!S.open?"block":"none";
  var on=ok&&S.open;S.panel.classList.toggle("on",on);S.panel.classList.toggle("mob",mob());
  var body=S.panel.querySelector("#lb-body"),tb=S.panel.querySelector("#lb-tb");
  if(S.mode!=="box"&&!wideOk()){S.mode="box";S.ox=0;S.oy=0;}
  var wide=on&&S.mode!=="box";
  if(!S.wide){S.wide=document.createElement("div");S.wide.className="lb-wide";S.wide.id="lb-wide";document.body.appendChild(S.wide);}
  var host=wide?S.wide:body;if(S.svg.parentNode!==host)host.insertBefore(S.svg,host.firstChild);
  S.wide.style.display=wide?"block":"none";S.wide.style.pointerEvents=S.svg.style.pointerEvents=(wide&&S.mode==="click")?"none":"";
  S.panel.classList.toggle("wide",wide);
  if(S.mode==="box"&&(S.ox||S.oy)){S.ox=0;S.oy=0;}
  if(on&&!S.wasOn&&!mob()){S.panel.style.left="10px";S.panel.style.top="10px";}
  if(!on&&window.LuminaTeach&&LuminaTeach.mine())LuminaTeach.stop();   /* papan ditutup -> mode Tutor mati */
  S.wasOn=on;
  tb.style.display=S.min?"none":"";body.style.display=S.min?"none":"";
  if(S.min){S.panel.style.height="auto";}else if(S.panel.style.height==="auto"&&!wide)S.panel.style.height="400px";
  try{document.body.style.paddingBottom=(on&&mob()&&!S.min&&!wide)?"52vh":"";}catch(e){}
  if(on){draw();sync();}}
function reset(){S.color=COLORS[0];S.w=0.8;S.pt=11;S.mode="box";S.ox=0;S.oy=0;S.objs=[];S.undo=[];S.redo=[];S.sel=null;S.push.y=12;S.tool="text";if(S.ta){S.ta.parentNode&&S.ta.parentNode.removeChild(S.ta);S.ta=null;}if(S.svg)draw();render();sync();}

function tick(){if(!S.panel&&allowed())build();if(S.panel){attach();render();}}
var tm=null;function later(){clearTimeout(tm);tm=setTimeout(tick,150);}
function init(){loadFlag();if(window.LuminaTeach)LuminaTeach.onChange(function(){try{sync();}catch(e){}});new MutationObserver(function(m){for(var i=0;i<m.length;i++){var t=m[i].target;if(t&&t.closest&&t.closest("#lb-panel"))continue;later();return;}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
  setInterval(tick,2000);tick();}
window.addEventListener("selectstart",function(e){var t=e.target;t=t&&t.nodeType===3?t.parentNode:t;if(t&&t.closest&&t.closest(".lb-ed"))e.stopImmediatePropagation();},true);
window.LuminaBoard={trProg:trProg,trEnd:trEnd,addTranscript:addTranscript,_rich:richOf,reset:reset,toBoard:toBoard,_state:S,_allowed:allowed};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
