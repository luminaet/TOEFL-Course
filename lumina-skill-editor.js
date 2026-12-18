/* Lumina Skill Editor v12 — mengedit halaman materi (Skill 1–8) langsung pada tampilannya.
   Pasang di halaman materi dengan dua baris sebelum </body>:
     <script src="lumina-core.js"></script>
     <script src="lumina-skill-editor.js"></script>
   Buka halaman dengan ?edit=1 (atau dari Content Manager) lalu masuk sebagai admin.
   v2: font (jenis/ukuran/warna), warna bebas, warna/ukuran/border/kolom kartu, undo/redo.
   v12: tombol "🎯 Soal interaktif" (edit semua latihan interaktif halaman: Subject Spotter, drill pilihan ganda, dst.)
        dan chip mengambang di bagian hero (tambah / gandakan / hapus / ganti warna). Wajib memakai lumina-core.js terbaru.
   Skrip ini juga menggantikan L.sanitizeRich agar gaya tersebut tidak terbuang saat disimpan/ditampilkan. */
(function(){
"use strict";
var L=window.Lumina; if(!L)return;
var PID=(location.pathname.split("/").pop()||"index").replace(/\.html?$/i,"")||"page";
var wantEdit=/[?&]edit(=|&|$)/.test(location.search);
var cms=null, editing=false, selected=null, dirty=false, savedRange=null;
var HL=["#fff3a3","#c9f2d9","#ffd3de","#cfe3ff","#ffdcb0","#e2e8f0"], TC=["#000000","#334155","#64748b","#dc2626","#2563eb","#16a34a","#d97706","#7c3aed"];
var CPX=null,SHADES=[50,100,200,300,400,500,600,700,800,900];
var NEUTRAL=["#000000","#020617","#0f172a","#1e293b","#334155","#475569","#64748b","#94a3b8","#cbd5e1","#e2e8f0","#f1f5f9","#f8fafc","#ffffff"];
var FAM=[
 ["Gray",["#f9fafb","#f3f4f6","#e5e7eb","#d1d5db","#9ca3af","#6b7280","#4b5563","#374151","#1f2937","#111827"]],
 ["Emerald",["#ecfdf5","#d1fae5","#a7f3d0","#6ee7b7","#34d399","#10b981","#059669","#047857","#065f46","#064e3b"]],
 ["Teal",["#f0fdfa","#ccfbf1","#99f6e4","#5eead4","#2dd4bf","#14b8a6","#0d9488","#0f766e","#115e59","#134e4a"]],
 ["Indigo",["#eef2ff","#e0e7ff","#c7d2fe","#a5b4fc","#818cf8","#6366f1","#4f46e5","#4338ca","#3730a3","#312e81"]],
 ["Blue",["#eff6ff","#dbeafe","#bfdbfe","#93c5fd","#60a5fa","#3b82f6","#2563eb","#1d4ed8","#1e40af","#1e3a8a"]],
 ["Rose",["#fff1f2","#ffe4e6","#fecdd3","#fda4af","#fb7185","#f43f5e","#e11d48","#be123c","#9f1239","#881337"]],
 ["Amber",["#fffbeb","#fef3c7","#fde68a","#fcd34d","#fbbf24","#f59e0b","#d97706","#b45309","#92400e","#78350f"]],
 ["Red",["#fef2f2","#fee2e2","#fecaca","#fca5a5","#f87171","#ef4444","#dc2626","#b91c1c","#991b1b","#7f1d1d"]],
 ["Orange",["#fff7ed","#ffedd5","#fed7aa","#fdba74","#fb923c","#f97316","#ea580c","#c2410c","#9a3412","#7c2d12"]],
 ["Green",["#f0fdf4","#dcfce7","#bbf7d0","#86efac","#4ade80","#22c55e","#16a34a","#15803d","#166534","#14532d"]],
 ["Sky",["#f0f9ff","#e0f2fe","#bae6fd","#7dd3fc","#38bdf8","#0ea5e9","#0284c7","#0369a1","#075985","#0c4a6e"]],
 ["Violet",["#f5f3ff","#ede9fe","#ddd6fe","#c4b5fd","#a78bfa","#8b5cf6","#7c3aed","#6d28d9","#5b21b6","#4c1d95"]],
 ["Pink",["#fdf2f8","#fce7f3","#fbcfe8","#f9a8d4","#f472b6","#ec4899","#db2777","#be185d","#9d174d","#831843"]]
];
function esc(s){return L.esc(s);}
function dec(s){var t=document.createElement("textarea");t.innerHTML=String(s==null?"":s);return t.value;}

/* ---------- soal interaktif (mountPick / mountMcq / mount… milik halaman) ---------- */
var WREG=[]; /* {id,name,fn,cfg,orig} — urutan = urutan tampil di halaman */
function wClone(o){return JSON.parse(JSON.stringify(o));}
function wSnap(cfg){
 return {title:String(cfg.title==null?"":cfg.title),sub:String(cfg.sub==null?"":cfg.sub),prompt:cfg.prompt==null?null:String(cfg.prompt),
  items:wClone(cfg.items||[]),cats:Array.isArray(cfg.cats)?cfg.cats.map(function(c){return [String(c[0]),dec(c[1])];}):null};
}
function wKind(rec){
 var it=rec.cfg.items[0]||rec.orig.items[0];
 if(it&&Array.isArray(it.o))return "mcq";
 if(it&&typeof it.s==="string")return "pick";
 return /Mcq/i.test(rec.name)?"mcq":"pick";
}
function wOverride(id){var s=cms&&cms.skills&&cms.skills[PID];return(s&&s.widgets&&s.widgets[id])||null;}
/* bersihkan + samakan bentuk (dipakai saat simpan dan saat menerapkan data dari server) */
function wNorm(d,rec){
 var kind=wKind(rec),rich=function(x){return L.sanitizeRich(String(x==null?"":x));},oc=rec.orig.cats;
 var r={title:rich(d.title),sub:rich(d.sub),prompt:null,items:[],cats:null};
 if(kind==="pick")r.prompt=String(d.prompt==null?(rec.orig.prompt||""):d.prompt).replace(/[<>]/g,"").trim();
 if(oc)r.cats=oc.map(function(c,i){var lb=d.cats&&d.cats[i]?String(d.cats[i][1]).replace(/[<>]/g,"").trim():"";return [c[0],lb||c[1]];});
 (d.items||[]).forEach(function(it){
  if(!it||typeof it!=="object")return;
  if(kind==="pick"){r.items.push({s:String(it.s==null?"":it.s).replace(/[<>]/g,"").replace(/\s+/g," ").trim(),why:rich(it.why)});return;}
  var o=Array.isArray(it.o)?it.o.map(function(t){return String(t==null?"":t).trim();}):["",""],a=Math.max(0,Math.min(o.length-1,Math.round(Number(it.a))||0)),x={s:rich(it.s),o:o,a:a,why:rich(it.why)};
  if(oc){var ok=oc.some(function(c){return c[0]===it.c;});x.c=ok?it.c:oc[0][0];}
  r.items.push(x);
 });
 return r;
}
function wSet(rec,d){
 var c=rec.cfg;c.title=d.title;c.sub=d.sub;if(d.prompt!=null)c.prompt=d.prompt;
 c.items.length=0;d.items.forEach(function(it){c.items.push(wClone(it));});
 if(rec.orig.cats&&d.cats)c.cats=d.cats.map(function(x){return [x[0],esc(x[1])];});
}
function wRemount(rec){
 var root=document.getElementById(rec.id);if(!root||!root.parentNode)return;
 var f=root.cloneNode(false);root.parentNode.replaceChild(f,root); /* elemen baru = pendengar klik lama ikut hilang */
 try{rec.fn.call(window,rec.id,rec.cfg);}catch(e){}
}
function wApply(rec,remount){
 var ov=wOverride(rec.id),target=ov?wNorm(ov,rec):wClone(rec.orig),before=JSON.stringify(wSnap(rec.cfg));
 wSet(rec,target);
 if(remount&&JSON.stringify(wSnap(rec.cfg))!==before)wRemount(rec);
}
function wApplyAll(){WREG.forEach(function(r){try{wApply(r,true);}catch(e){}});}
(function(){
 Object.keys(window).filter(function(k){return /^mount[A-Z]\w*$/.test(k)&&typeof window[k]==="function"&&!window[k].__lw;}).forEach(function(name){
  var orig=window[name];
  var w=function(id,cfg){
   if(typeof id==="string"&&cfg&&typeof cfg==="object"&&Array.isArray(cfg.items)){
    var rec=null;WREG.forEach(function(r){if(r.id===id)rec=r;});
    if(!rec){rec={id:id,name:name,fn:orig,cfg:cfg,orig:wSnap(cfg)};WREG.push(rec);}else rec.cfg=cfg;
    if(cms){try{wApply(rec,false);}catch(e){}}
   }
   return orig.apply(this,arguments);
  };
  w.__lw=1;window[name]=w;
 });
})();

/* ---------- penyaring HTML "kaya" (menggantikan L.sanitizeRich) ---------- */
(function(){
 var RICH={},DROP={};
 "DIV SPAN P BR B STRONG I EM U S MARK UL OL LI H1 H2 H3 H4 H5 H6 A TABLE THEAD TBODY TFOOT TR TH TD CODE PRE BLOCKQUOTE HR SUB SUP SMALL".split(" ").forEach(function(t){RICH[t]=1;});
 "SCRIPT STYLE IFRAME OBJECT EMBED LINK META NOSCRIPT TEMPLATE SVG MATH FORM INPUT BUTTON TEXTAREA SELECT".split(" ").forEach(function(t){DROP[t]=1;});
 var CLASS_RE=/^[\w\s\-:\/\[\]\.%#(),!@=+*]*$/;
 var C=/^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}(\.\d+)?\s*(,\s*\d{1,3}(\.\d+)?\s*){2}(,\s*[\d.]+\s*)?\)|[a-z]{3,20})$/i;
 var SZ=/^(auto|0|-?[\d.]+(px|%|em|rem|vw|vh)?)(\s+(auto|0|-?[\d.]+(px|%|em|rem)?)){0,3}$/;
 var STY={"color":C,"background-color":C,"border-color":C,
  "border-style":/^(solid|dashed|dotted|none)$/,"border-width":SZ,"border-radius":SZ,
  "width":SZ,"max-width":SZ,"height":SZ,"min-height":SZ,"padding":SZ,"margin":SZ,"gap":SZ,"font-size":SZ,
  "font-family":/^[\w\s,'"\-]{1,100}$/,
  "font-weight":/^(normal|bold|[1-9]00)$/,"font-style":/^(normal|italic)$/,
  "text-decoration":/^(none|underline|line-through)([\sa-z0-9().,#%-]*)$/i,
  "text-align":/^(left|right|center|justify)$/,"line-height":/^[\d.]+(px|em|rem|%)?$/,
  "box-sizing":/^(border-box|content-box)$/,"flex":/^(none|auto|[\d.]+(\s+[\d.]+)?(\s+(auto|[\d.]+(px|%)?))?)$/,"border-collapse":/^(collapse|separate)$/,
  "grid-template-columns":/^repeat\(\s*\d{1,2}\s*,\s*minmax\(\s*0(px)?\s*,\s*1fr\s*\)\s*\)$/};
 function styleOf(el){
  var out=[];
  Object.keys(STY).forEach(function(p){
   var v=(el.style.getPropertyValue(p)||"").trim();
   if(v&&!/url|expression|javascript|[@\\;{}<>]/i.test(v)&&STY[p].test(v))out.push(p+":"+v);
  });
  return out.join(";");
 }
 function walk(src,dst,doc){
  Array.prototype.slice.call(src.childNodes).forEach(function(ch){
   if(ch.nodeType===3){dst.appendChild(doc.createTextNode(ch.nodeValue));return;}
   if(ch.nodeType!==1)return;
   var tag=ch.tagName;
   if(DROP[tag])return;
   if(!RICH[tag]){walk(ch,dst,doc);return;}
   var el=doc.createElement(tag.toLowerCase());
   var cls=(ch.getAttribute("class")||"").split(/\s+/).filter(function(c){return c&&c.indexOf("lum-")!==0;}).join(" ");
   if(cls&&cls.length<600&&CLASS_RE.test(cls))el.setAttribute("class",cls);
   var rid=ch.getAttribute("id");if(rid&&/^quiz-[a-z-]{1,30}$/.test(rid))el.setAttribute("id",rid);
   if(tag==="A"){var href=L.safeUrl(ch.getAttribute("href"));if(href){el.setAttribute("href",href);el.setAttribute("target","_blank");el.setAttribute("rel","noopener noreferrer");}}
   if(tag==="TD"||tag==="TH"){["colspan","rowspan"].forEach(function(a){var v=ch.getAttribute(a);if(v&&/^\d{1,2}$/.test(v))el.setAttribute(a,v);});}
   var st=styleOf(ch);if(st)el.setAttribute("style",st);
   walk(ch,el,doc);dst.appendChild(el);
  });
 }
 L.sanitizeRich=function(html){
  var src=new DOMParser().parseFromString("<body>"+String(html||""),"text/html").body;
  var doc=document.implementation.createHTMLDocument(""),wrap=doc.createElement("div");
  walk(src,wrap,doc);return wrap.innerHTML;
 };
})();

/* sembunyikan sebentar agar tidak berkedip saat konten tersimpan diterapkan */
var hide=document.createElement("style");hide.id="lum-hide";hide.textContent="main{visibility:hidden}";document.head.appendChild(hide);
function reveal(){var h=document.getElementById("lum-hide");if(h)h.remove();}
setTimeout(reveal,2500);

var css=document.createElement("style");
css.textContent=[
".lum-sel{outline:2px dashed #e11d48!important;outline-offset:2px;resize:both;overflow:auto}",
"body.lum-edit{padding-bottom:260px}",
"body.lum-edit main .tab-content{outline:2px dashed #14b8a6;outline-offset:6px;border-radius:10px}",
"body.lum-edit main .tab-content:focus{outline-style:solid}",
"#lum-bar{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;width:max-content;max-width:96vw;max-height:48vh;overflow:auto;background:#0f172a;color:#cbd5e1;border-radius:14px;padding:8px 10px;box-shadow:0 10px 40px #0009;font:600 12px 'Plus Jakarta Sans',system-ui,sans-serif}",
"#lum-bar .r{display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:center;margin:3px 0}",
"#lum-bar button,#lum-bar select,#lum-bar input[type=number],.lum-fab{background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:7px;min-width:28px;height:28px;padding:0 9px;font:inherit;cursor:pointer}",
"#lum-bar input[type=number]{width:60px;cursor:text}",
"#lum-bar input[type=color]{width:30px;height:28px;padding:1px;border:1px solid #334155;border-radius:7px;background:#fff;cursor:pointer}",
"#lum-bar button:hover{background:#334155}",
"#lum-bar button.on{background:#14b8a6;color:#04201c;border-color:#14b8a6}",
"#lum-bar button:disabled{opacity:.4;cursor:not-allowed}",
"#lum-bar .sw{min-width:20px;width:20px;height:20px;padding:0;border-radius:50%}",
"#lum-bar .sep{width:1px;height:22px;background:#334155;margin:0 3px}",
"#lum-bar .lbl{font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px}",
"#lum-bar .pri{background:#14b8a6;color:#04201c;border-color:#14b8a6}",
"#lum-bar .dng{background:#7f1d1d;border-color:#991b1b;color:#fecaca}",
"#lum-r2,#lum-r3,#lum-r4{background:#1b2a47;border-radius:9px;padding:4px 6px}",
"body.lum-edit .fchip{animation:none!important}",
".lum-wedit{position:absolute;top:8px;right:8px;z-index:5;background:#0f172a;color:#5eead4;border:1px solid #14b8a6;border-radius:8px;padding:3px 10px;font:700 11px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 12px #0004}.lum-wedit:hover{background:#134e4a}",
".lum-card .fld{display:grid;gap:4px;margin-bottom:10px}.lum-card .fld input[type=text],.lum-card .fld textarea,.lum-card .fld select{box-sizing:border-box;max-width:100%}.lum-card .fl{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#475569}.lum-card .ftools{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.lum-card .ftools .b{padding:3px 9px}.lum-card .ftools .tl{font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.4px;margin-left:4px}.lum-card .sw2{width:20px;height:20px;border-radius:50%;border:1px solid #94a3b8;padding:0;cursor:pointer}.lum-card .sw2.h{border-radius:5px}.lum-card .ftools input[type=color]{width:26px;height:24px;padding:0;border:1px solid #94a3b8;border-radius:5px;background:#fff;cursor:pointer}.lum-card .ftools select{padding:3px 6px;font-size:12px}.lum-card .lw-pv{border-left:3px solid #14b8a6;background:#f0fdfa;border-radius:6px;padding:6px 10px;font-size:13px;line-height:1.7;color:#0f172a}.lum-card .lw-pv:empty{display:none}.lum-card select{border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;font:inherit;font-size:13px;background:#fff;max-width:100%}",
"#lum-fold{display:none}",
"::highlight(lum-sel){background-color:rgba(59,130,246,.38);color:inherit}",
"@media (max-width:700px),(pointer:coarse) and (max-width:1100px){#lum-bar{left:0;right:0;bottom:0;transform:none;width:100%;max-width:100%;box-sizing:border-box;max-height:23vh;border-radius:12px 12px 0 0;padding:3px 6px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:contain}#lum-bar .r{gap:3px;margin:2px 0;justify-content:flex-start}#lum-bar>.r:nth-child(2){padding-right:34px}#lum-bar button,#lum-bar select,#lum-bar input[type=number]{min-width:26px;height:26px;padding:0 6px;font-size:11px}#lum-bar input[type=number]{width:48px}#lum-bar .sw{min-width:18px;width:18px;height:18px;padding:0}#lum-fold{display:block;position:sticky;top:0;float:right;height:0;z-index:3;overflow:visible}#lum-fold button{width:30px;height:28px;font-size:15px;line-height:1;padding:0;background:#334155;border-color:#475569}#lum-bar.fold{max-height:none;overflow:hidden;min-height:34px}#lum-bar.fold>*:not(#lum-fold){display:none}#lum-bar.fold #lum-fold{float:none;height:auto;text-align:right}}",
".lum-fab{position:fixed;right:14px;bottom:14px;z-index:99998;height:36px;box-shadow:0 6px 20px #0006}",
".lum-modal{position:fixed;inset:0;background:#0009;z-index:100000;display:grid;place-items:center;padding:16px;font-family:'Plus Jakarta Sans',system-ui,sans-serif}",
".lum-card{background:#fff;color:#0f172a;border-radius:14px;padding:20px;width:100%;max-width:640px;max-height:90vh;overflow:auto}",
".lum-card h3{margin:0 0 12px;font-size:17px}",
".lum-card label{display:grid;gap:4px;font-size:12px;font-weight:700;color:#475569;margin-bottom:10px}",
".lum-card input[type=text],.lum-card input[type=password],.lum-card textarea{width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px}",
".lum-card .b{border:0;border-radius:8px;padding:9px 14px;font:700 12px inherit;cursor:pointer;background:#0f172a;color:#fff}",
".lum-card .b.s{background:#e2e8f0;color:#334155}.lum-card .b.d{background:#fee2e2;color:#991b1b}",
".lum-q{border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:12px;background:#f8fafc}",
".lum-opt{display:flex;gap:8px;align-items:center;margin-bottom:6px}.lum-opt input[type=text]{flex:1}",
".lum-err{color:#b91c1c;font-size:12px;margin:0 0 10px}",
"#lum-pal{position:fixed;left:50%;transform:translateX(-50%);z-index:100000;width:min(600px,94vw);overflow:auto;background:#0f172a;color:#cbd5e1;border:1px solid #334155;border-radius:12px;padding:10px 12px;box-shadow:0 12px 40px #000a;font:600 12px 'Plus Jakarta Sans',system-ui,sans-serif}",
"#lum-pal .ph{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;color:#e2e8f0;position:sticky;top:-10px;background:#0f172a;padding:4px 0;z-index:1}",
"#lum-pal .pl{font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;margin:8px 0 4px}",
"#lum-pal .pg{display:flex;flex-wrap:wrap;gap:4px}",
"#lum-pal .ps{width:24px;height:24px;border-radius:6px;border:1px solid #475569;padding:0;cursor:pointer}",
"#lum-pal .ps:hover{outline:2px solid #14b8a6;outline-offset:1px}",
"#lum-pal button[data-pc]{background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:7px;height:26px;padding:0 9px;cursor:pointer;font:inherit}",
"#lum-toast{position:fixed;left:50%;top:70px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:9px 16px;border-radius:9px;font:600 13px system-ui;z-index:100001;opacity:0;transition:.25s;pointer-events:none}",
"#lum-toast.on{opacity:1}",
"main .tab-content [style*='width']:not(td):not(th){max-width:100%!important;box-sizing:border-box}",
"main .tab-content table{max-width:100%}",
"@media(max-width:640px){main .tab-content [style*='grid-template-columns']{grid-template-columns:1fr!important}}",
"@media(max-width:640px){main .tab-content .kotak-teks{width:100%!important;margin-left:0!important;margin-right:0!important}main .tab-content :has(>[style*='flex:']){flex-wrap:wrap}main .tab-content [style*='flex:']{flex:1 1 100%!important;width:100%!important}main .tab-content [style^='width:']:not(td):not(th),main .tab-content [style*=';width:']:not(td):not(th),main .tab-content [style*='; width:']:not(td):not(th){width:100%!important}}"
].join("\n");
document.head.appendChild(css);

function toast(m){var t=document.getElementById("lum-toast");if(!t){t=document.createElement("div");t.id="lum-toast";document.body.appendChild(t);}t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove("on");},2400);}
function isAdmin(){var a=L.currentAccount(cms);return !!a&&a.role==="admin";}
function sections(){return Array.prototype.slice.call(document.querySelectorAll("main .tab-content"));}
function $(id){return document.getElementById(id);}

/* ---------- menerapkan konten tersimpan ---------- */
function cleanQ(q,i){
 var opts=(q.options||[]).map(function(o){return {text:L.sanitizeHTML(o.text),isCorrect:!!o.isCorrect};});
 return {id:i+1,question:L.sanitizeHTML(q.question),options:opts,explanation:L.sanitizeHTML(q.explanation)};
}
function setScoreText(){var el=document.getElementById("quiz-score");if(el&&typeof quizQuestions!=="undefined")el.textContent="0 / "+quizQuestions.length;}
function applySaved(){
 var s=cms.skills&&cms.skills[PID];
 if(s){
  if(s.title){var h1=document.querySelector("header h1");if(h1)h1.textContent=s.title;}
  sections().forEach(function(sec){if(typeof s.sections[sec.id]==="string")sec.innerHTML=L.sanitizeRich(s.sections[sec.id]);});
  if(Array.isArray(s.quiz)&&typeof quizQuestions!=="undefined"){
   quizQuestions.length=0;s.quiz.forEach(function(q,i){quizQuestions.push(cleanQ(q,i));});
   if(typeof userAnswers!=="undefined")Object.keys(userAnswers).forEach(function(k){delete userAnswers[k];});
  }
 }
 if(typeof renderQuiz==="function")renderQuiz();
 setScoreText();loadFonts(false);wApplyAll();
}

/* ---------- login ---------- */
function modal(html){var m=document.createElement("div");m.className="lum-modal";m.innerHTML='<div class="lum-card">'+html+'</div>';document.body.appendChild(m);return m;}
function showLogin(){
 var m=modal('<h3>🔒 Login admin</h3><p style="margin:0 0 12px;font-size:13px;color:#64748b">Masuk dengan akun admin untuk mengedit halaman ini.</p><form id="lum-lf"><label>Username<input type="text" id="lum-u" autocomplete="username" required></label><label>Password<input type="password" id="lum-p" autocomplete="current-password" required></label><p class="lum-err" id="lum-e" style="display:none"></p><div style="display:flex;gap:8px"><button class="b" type="submit">Masuk</button><button class="b s" type="button" id="lum-c">Batal</button></div></form>');
 var fails=0;
 m.querySelector("#lum-u").focus();
 m.querySelector("#lum-c").onclick=function(){m.remove();};
 m.querySelector("#lum-lf").onsubmit=function(e){
  e.preventDefault();
  var er=m.querySelector("#lum-e"),btn=m.querySelector("button[type=submit]");
  btn.disabled=true;er.style.display="none";
  L.remoteLogin(m.querySelector("#lum-u").value,m.querySelector("#lum-p").value).then(function(a){
   if(!a||a.role!=="admin"){
    L.setSession(null);
    er.textContent="Akun ini bukan admin.";er.style.display="block";btn.disabled=false;return;
   }
   L.setSession(a);m.remove();
   L.load().then(function(d){cms=d;enterEdit();}).catch(function(){enterEdit();});
  }).catch(function(err){
   m.querySelector("#lum-p").value="";
   if(err&&err.api)fails++;
   er.textContent=(fails>=5)?"Terlalu banyak percobaan. Muat ulang halaman.":((err&&err.message)||"Username atau password salah.");
   er.style.display="block";
   btn.disabled=(fails>=5);
  });
 };
}

/* ---------- riwayat undo/redo ---------- */
var hist=[],hp=-1,stT=null;
function state(){
 return sections().map(function(sec){
  var c=sec.cloneNode(true);
  Array.prototype.forEach.call(c.querySelectorAll(".lum-sel"),function(x){x.classList.remove("lum-sel");});
  var q=c.querySelector("#quiz-container");if(q)q.innerHTML="";
  return c.innerHTML;
 });
}
function updUndo(){var u=$("lum-undo"),r=$("lum-redo");if(u)u.disabled=hp<=0;if(r)r.disabled=hp>=hist.length-1;}
function snap(){
 var st=state(),key=st.join("\u0001");
 if(hp>=0&&hist[hp].key===key){updUndo();return;}
 hist=hist.slice(0,hp+1);hist.push({key:key,st:st});if(hist.length>80)hist.shift();hp=hist.length-1;
 dirty=true;updUndo();
}
function snapSoon(){clearTimeout(stT);stT=setTimeout(snap,350);}
function restore(st){
 sections().forEach(function(sec,i){
  var live=sec.querySelector("#quiz-container");
  sec.innerHTML=st[i];
  if(live){var ph=sec.querySelector("#quiz-container");if(ph)ph.replaceWith(live);}
 });
 select(null);
}
function step(n){
 clearTimeout(stT);snap();
 if(hp+n<0||hp+n>=hist.length)return;
 hp+=n;restore(hist[hp].st);setCell(null);dirty=true;updUndo();
}

/* ---------- seleksi teks ---------- */
function secOf(node){
 if(!node)return null;if(node.nodeType===3)node=node.parentNode;
 var s=node.closest&&node.closest(".tab-content");
 return(s&&s.closest("main")&&!node.closest("#quiz-container"))?s:null;
}
/* Blok teks tetap terlihat walau HP menyembunyikan seleksi asli saat toolbar disentuh
   (memakai CSS Custom Highlight; browser lama tetap bekerja, hanya efek visualnya tidak ada). */
function updateHl(){
 if(!window.CSS||!CSS.highlights||typeof Highlight==="undefined")return;
 try{
  if(editing&&savedRange&&!savedRange.collapsed&&secOf(savedRange.commonAncestorContainer))CSS.highlights.set("lum-sel",new Highlight(savedRange));
  else CSS.highlights.delete("lum-sel");
 }catch(e){}
}
document.addEventListener("pointerdown",function(e){ /* klik di luar teks & toolbar = lepas blok */
 if(!editing||!savedRange||!e.target||!e.target.closest)return;
 if(e.target.closest("#lum-bar,#lum-pal,.lum-card,#lum-dlg")||secOf(e.target))return;
 savedRange=null;updateHl();
},true);
function onSelChange(){
 var s=getSelection();
 if(s.rangeCount&&secOf(s.anchorNode)){savedRange=s.getRangeAt(0).cloneRange();setCell(cellOf(s.anchorNode));setChip(chipOf(s.anchorNode));if(editing){keepSelVisible();syncTx();}updateHl();}
}

/* ---------- kolom font/ukuran/warna ikut menampilkan format teks yang sedang diblok/kursor ---------- */
function setSelVal(el,val,label){
 if(!el)return;
 var found=null;
 Array.prototype.forEach.call(el.options,function(o){if(!o.dataset.cur&&o.value===val)found=o;});
 var cur=el.querySelector("option[data-cur]");
 if(found){if(cur)cur.remove();el.value=val;return;}
 if(!cur){cur=document.createElement("option");cur.dataset.cur="1";el.appendChild(cur);}
 cur.value=val;cur.textContent=label;el.value=val;
}
function famKey(f){return String(f||"").split(",")[0].replace(/['"]/g,"").trim().toLowerCase();}
function syncTx(){
 if(!editing||!savedRange||!$("lum-bar"))return;
 var n=savedRange.startContainer;
 if(!savedRange.collapsed&&n.nodeType===3&&savedRange.startOffset>=n.nodeValue.length&&n.nextSibling)n=n.nextSibling;
 if(n.nodeType===1&&!savedRange.collapsed){var ch=n.childNodes[savedRange.startOffset];while(ch&&ch.nodeType===1&&ch.firstChild)ch=ch.firstChild;if(ch)n=ch;}
 if(n.nodeType===3)n=n.parentNode;
 if(!n||!secOf(n))return;
 var cs=getComputedStyle(n);
 /* jenis font */
 var fk=famKey(cs.fontFamily),fo=null,fs=$("tx-font");
 Array.prototype.forEach.call(fs.options,function(o){if(!o.dataset.cur&&o.value&&famKey(o.value)===fk)fo=o;});
 setSelVal(fs,fo?fo.value:"\u0001"+fk,fo?"":(fk?fk.replace(/\b\w/g,function(c){return c.toUpperCase();}):"Font…"));
 /* ukuran */
 var px=Math.round(parseFloat(cs.fontSize))||0;
 setSelVal($("tx-size"),String(px),px+" px");
 /* spasi baris */
 var bk=blockOfNode(n)||n,cb=getComputedStyle(bk),fz=parseFloat(cb.fontSize)||16,lv=cb.lineHeight,rt=(lv==="normal")?1.2:parseFloat(lv)/fz;
 rt=Math.round(rt*100)/100;if(rt>0)setSelVal($("tx-lh"),String(rt),rt+"×");
 /* warna teks */
 $("tx-fg").value=hex(cs.color);
 /* sorotan: dari elemen inline terdekat yang punya latar */
 var hl=null,e=n,sec=secOf(n);
 while(e&&e!==sec){
  var c2=getComputedStyle(e);
  if(c2.display!=="inline")break;
  if(c2.backgroundColor!=="rgba(0, 0, 0, 0)"&&c2.backgroundColor!=="transparent"){hl=hex(c2.backgroundColor);break;}
  e=e.parentElement;
 }
 if(hl)$("tx-hl").value=hl;
 /* tombol B/I/U/S & rata teks yang aktif */
 Array.prototype.forEach.call($("lum-bar").querySelectorAll("button[data-cmd]"),function(b){
  var c3=b.dataset.cmd;if(c3==="link"||c3==="unlink"||c3==="removeFormat")return;
  var on=false;try{on=document.queryCommandState(c3);}catch(x){}
  b.classList.toggle("on",!!on);
 });
}
function fmt(fn,needRange){
 var sec=savedRange?secOf(savedRange.commonAncestorContainer):null;
 if(!sec){toast("Blok (pilih) teks dulu, lalu pilih formatnya");return;}
 if(needRange&&savedRange.collapsed){toast("Blok teks yang ingin diubah dulu");return;}
 try{sec.focus({preventScroll:true});}catch(e){sec.focus();}
 var s=getSelection();s.removeAllRanges();s.addRange(savedRange);
 fn();
 var s2=getSelection();if(s2.rangeCount&&secOf(s2.getRangeAt(0).commonAncestorContainer))savedRange=s2.getRangeAt(0).cloneRange();
 snap();syncTx();updateHl();
}
function setSize(px){
 fmt(function(){
  document.execCommand("styleWithCSS",false,false);
  document.execCommand("fontSize",false,"7");
  document.execCommand("styleWithCSS",false,true);
  var spans=[];
  Array.prototype.slice.call(document.querySelectorAll('main font[size="7"]')).forEach(function(f){
   var sp=document.createElement("span");sp.style.fontSize=px+"px";
   while(f.firstChild)sp.appendChild(f.firstChild);
   f.parentNode.replaceChild(sp,f);spans.push(sp);
  });
  if(spans.length){ /* pertahankan blok teks setelah ukuran diganti */
   var rg=document.createRange();rg.setStartBefore(spans[0]);rg.setEndAfter(spans[spans.length-1]);
   var sl=getSelection();sl.removeAllRanges();sl.addRange(rg);
  }
 },true);
}
function setFg(c){fmt(function(){document.execCommand("styleWithCSS",false,true);document.execCommand("foreColor",false,c);});}
function setHl(c){fmt(function(){document.execCommand("styleWithCSS",false,true);if(!document.execCommand("hiliteColor",false,c))document.execCommand("backColor",false,c);});}
/* ---------- jarak spasi antar baris (line-height) ---------- */
function blockOfNode(n){
 var sec=secOf(n);if(n&&n.nodeType===3)n=n.parentNode;
 while(n&&n!==sec&&n.nodeType===1){
  var d=getComputedStyle(n).display;
  if(d!=="inline"&&d!=="contents"&&d!=="none")return n;
  n=n.parentElement;
 }
 return null;
}
function setLh(v){
 fmt(function(){
  var r=savedRange,blocks=[];
  function add(b){if(b&&blocks.indexOf(b)<0)blocks.push(b);}
  if(r.collapsed)add(blockOfNode(r.startContainer));
  else{
   var root=r.commonAncestorContainer;if(root.nodeType===3)root=root.parentNode;
   var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),t;
   while((t=w.nextNode())){if(t.nodeValue.trim()&&r.intersectsNode(t))add(blockOfNode(t));}
   if(!blocks.length)add(blockOfNode(r.startContainer));
  }
  if(!blocks.length){toast("Letakkan kursor di dalam paragraf dulu");return;}
  blocks.forEach(function(b){
   if(v==="auto")b.style.removeProperty("line-height");else b.style.lineHeight=v;
   if(!b.getAttribute("style"))b.removeAttribute("style");
  });
 });
}
function setFont(f){fmt(function(){document.execCommand("styleWithCSS",false,true);document.execCommand("fontName",false,f);},true);}

/* ---------- lebar kotak (aman untuk anak flex, responsif di HP) ---------- */
function setW(el,n){
 el.style.width=n+"%";
 var par=el.parentElement;
 if(par&&/flex/.test(getComputedStyle(par).display))el.style.flex="0 0 auto";
}


/* ---------- daftar jenis font (g = nama Google Fonts bila perlu dimuat) ---------- */
var FONTS=[
 ["Sans-serif",[
  ["Plus Jakarta Sans","'Plus Jakarta Sans', sans-serif",0],["Poppins","Poppins, sans-serif",1],["Arial","Arial, Helvetica, sans-serif",0],["Verdana","Verdana, Geneva, sans-serif",0],
  ["Trebuchet MS","'Trebuchet MS', sans-serif",0],["Quicksand","Quicksand, sans-serif",1],["Oswald","Oswald, sans-serif",1]]],
 ["Serif",[
  ["Georgia","Georgia, serif",0],["Times New Roman","'Times New Roman', serif",0],["Merriweather","Merriweather, serif",1],["Playfair Display","'Playfair Display', serif",1]]],
 ["Monospace (kode)",[
  ["Fira Code","'Fira Code', monospace",0],["JetBrains Mono","'JetBrains Mono', monospace",1],["Courier New","'Courier New', monospace",0]]],
 ["Tulisan tangan & judul",[
  ["Caveat","Caveat, cursive",1],["Pacifico","Pacifico, cursive",1],["Dancing Script","'Dancing Script', cursive",1],["Lobster","Lobster, cursive",1],["Comic Sans MS","'Comic Sans MS', cursive",0],["Bebas Neue","'Bebas Neue', sans-serif",1]]]
];
function fontSel(){
 var h='<select id="tx-font" title="Jenis font (blok teks dulu)"><option value="">Font…</option>';
 FONTS.forEach(function(g){
  h+='<optgroup label="'+g[0]+'">'+g[1].map(function(f){return '<option value="'+f[1]+'" style="font-family:'+f[1]+'">'+f[0]+'</option>';}).join("")+'</optgroup>';
 });
 return h+'</select>';
}
function loadFonts(all){
 var json="";try{json=JSON.stringify((cms&&cms.skills&&cms.skills[PID])||{});}catch(e){}
 var names=[];
 FONTS.forEach(function(g){g[1].forEach(function(f){if(f[2]&&(all||json.indexOf(f[0])>=0))names.push(f[0]);});});
 if(!names.length)return;
 var url="https://fonts.googleapis.com/css2?"+names.map(function(n){return "family="+n.replace(/ /g,"+")+":wght@400;700";}).join("&")+"&display=swap";
 var l=document.getElementById("lum-gf");
 if(!l){l=document.createElement("link");l.id="lum-gf";l.rel="stylesheet";document.head.appendChild(l);}
 if(l.getAttribute("href")!==url)l.setAttribute("href",url);
}
/* ---------- toolbar ---------- */
function buildBar(){
 var sw=function(k,c){return '<button type="button" class="sw" data-'+k+'="'+c+'" style="background:'+c+'" title="'+(k==="hl"?"Sorot":"Warna teks")+'"></button>';};
 var bar=document.createElement("div");bar.id="lum-bar";
 bar.innerHTML=
 '<div id="lum-fold"><button type="button" data-act="fold" id="lum-foldb" title="Kecilkan toolbar" aria-label="Kecilkan toolbar">▾</button></div>'+
 '<div class="r">'+
  '<button data-act="undo" id="lum-undo" title="Urungkan (Ctrl+Z)">↶</button><button data-act="redo" id="lum-redo" title="Ulangi (Ctrl+Y)">↷</button><span class="sep"></span>'+
  '<button data-cmd="bold"><b>B</b></button><button data-cmd="italic"><i>I</i></button><button data-cmd="underline"><u>U</u></button><button data-cmd="strikeThrough"><s>S</s></button><span class="sep"></span>'+
  fontSel()+
  '<select id="tx-size" title="Ukuran font (blok teks dulu)"><option value="">Ukuran…</option>'+[11,12,13,14,16,18,20,24,28,32,40].map(function(n){return '<option value="'+n+'">'+n+' px</option>';}).join("")+'</select><span class="sep"></span>'+
  '<span class="lbl">Warna</span><input type="color" id="tx-fg" value="#dc2626" title="Warna teks bebas"><button data-pal="fg" title="Palet lengkap: hitam, abu-abu, dan warna halaman ini">🎨</button>'+TC.map(function(c){return sw("fg",c);}).join("")+'<button data-fg="inherit" title="Warna asli">✕</button><span class="sep"></span>'+
  '<span class="lbl">Sorot</span><input type="color" id="tx-hl" value="#fff3a3" title="Warna sorot bebas"><button data-pal="hl" title="Palet lengkap untuk sorotan">🎨</button>'+HL.map(function(c){return sw("hl",c);}).join("")+'<button data-hl="transparent" title="Hapus sorotan">✕</button><span class="sep"></span>'+
  '<span class="lbl">Spasi</span><select id="tx-lh" title="Jarak spasi antar baris (letakkan kursor di paragraf atau blok beberapa paragraf)"><option value="auto">Asli</option>'+["1","1.15","1.3","1.5","1.75","2","2.5","3"].map(function(n){return '<option value="'+n+'">'+n+'×</option>';}).join("")+'</select><span class="sep"></span>'+
  '<button data-cmd="justifyLeft" title="Rata kiri">⬅</button><button data-cmd="justifyCenter" title="Tengah">⬌</button><button data-cmd="justifyRight" title="Rata kanan">➡</button><span class="sep"></span>'+
  '<button data-cmd="insertUnorderedList">• Poin</button><button data-cmd="insertOrderedList">1. Nomor</button><button data-cmd="link">🔗</button><button data-cmd="unlink" title="Hapus link">⛓✕</button><button data-cmd="removeFormat" title="Bersihkan format teks">Tx</button>'+
 '</div>'+
 '<div class="r" id="lum-r2" hidden>'+
  '<b style="color:#fda4af">Kartu/kotak terpilih</b>'+
  '<span class="lbl">Isi</span><input type="color" id="cd-bg"><button data-pal="cd-bg" title="Palet warna isi kotak">🎨</button><span class="lbl">Garis</span><input type="color" id="cd-bc"><button data-pal="cd-bc" title="Palet warna garis">🎨</button><span class="lbl">Teks</span><input type="color" id="cd-fg"><button data-pal="cd-fg" title="Palet warna teks kotak">🎨</button>'+
  '<span class="lbl">Tebal garis</span><select id="cd-bw"><option>0</option><option>1</option><option>2</option><option>3</option><option>4</option><option>6</option></select>'+
  '<span class="lbl">Sudut</span><input type="number" id="cd-r" min="0" max="80">'+
  '<span class="lbl">Padding</span><input type="number" id="cd-p" min="0" max="80">'+
  '<span class="lbl">Lebar %</span><input type="number" id="cd-w" min="5" max="100">'+
  '<span class="lbl">Posisi</span><select id="cd-al"><option value="">…</option><option value="l">Kiri</option><option value="c">Tengah</option><option value="r">Kanan</option></select>'+
  '<span class="lbl">Tinggi px</span><input type="number" id="cd-h" min="0" max="2000">'+
  '<span class="lbl">Kolom</span><select id="cd-cols"><option value="">…</option><option value="0">Asli</option><option>1</option><option>2</option><option>3</option><option>4</option></select>'+
  '<span class="lbl">Jarak</span><input type="number" id="cd-gap" min="0" max="80">'+
  '<button data-blk="parent" title="Pilih elemen pembungkus (mis. wadah kolom)">⤴ Induk</button><button data-blk="rst" title="Hapus semua gaya buatan editor pada elemen ini">Reset gaya</button>'+
 '</div>'+
 '<div class="r">'+
  '<span class="lbl">Kartu</span><button data-blk="dup" title="Gandakan kartu/baris terpilih">⧉ Gandakan</button><button data-blk="up">↑</button><button data-blk="down">↓</button><button data-blk="del" class="dng">🗑 Hapus</button><button data-blk="note">＋ Catatan</button><button data-blk="chip" title="Tambah chip mengambang di bagian atas penjelasan (kursor di dalam chip = warna sama dengan chip itu)">🎈 ＋ Chip mengambang</button><button data-blk="box" title="Tambah kotak berisi teks">▢ ＋ Kotak teks</button><button data-blk="item" title="Tambah kotak bernomor (kotak di dalam kotak, seperti daftar 7 variasi). Dipilih/kursor di dalam satu kotak bernomor → kotak baru dibuat sesudahnya dan nomor otomatis diurutkan ulang">▣ ＋ Kotak bernomor</button><button data-blk="group" title="Tambah kotak pembungkus berjudul yang berisi beberapa kotak bernomor">▤ ＋ Kelompok kotak</button><button data-blk="sample" title="Tambah kotak contoh di dalam kotak bernomor yang sedang dipilih/kursor">▫ ＋ Contoh</button><button data-blk="text" title="Tambah paragraf teks (di dalam kotak terpilih, atau di bawah posisi kursor)">＋ Teks</button><button data-tb="new">▦ ＋ Tabel</button>'+
  '<span class="sep"></span><button data-act="quiz">❓ Soal kuis</button><button data-act="wid" title="Edit latihan interaktif di halaman ini (Subject Spotter, drill pilihan ganda, dll.)">🎯 Soal interaktif</button><button data-act="save" class="pri">💾 Simpan</button><button data-act="reset" class="dng" title="Kembalikan ke tampilan asli">↺ Asli</button><button data-act="exit">Keluar</button>'+
 '</div>'+
 '<div class="r" id="lum-r4" hidden>'+
  '<b style="color:#fde68a">Chip mengambang</b><span class="lbl">Warna</span>'+CHIPC.map(function(c){return '<button type="button" class="sw" data-chipc="'+c[0]+'" style="background:'+c[1]+'" title="'+c[2]+'"></button>';}).join("")+
  '<span class="lbl">Isi</span><input type="color" id="ch-bg" title="Warna latar chip bebas"><span class="lbl">Teks</span><input type="color" id="ch-fg" title="Warna huruf chip bebas"><button data-chip="reset" title="Kembali ke warna kelas bawaan">Warna asli</button><span class="sep"></span>'+
  '<button data-chip="add">＋ Chip</button><button data-chip="dup">⧉ Gandakan</button><button data-chip="del" class="dng">🗑 Hapus chip</button><span class="lbl">Ketik langsung di chip untuk mengganti teksnya</span>'+
 '</div>'+
 '<div class="r" id="lum-r3" hidden>'+
  '<b style="color:#99f6e4">Tabel</b>'+
  '<button data-tb="addrow">＋ Baris bawah</button><button data-tb="delrow" class="dng">− Baris</button><span class="sep"></span>'+
  '<button data-tb="addcoll">＋ Kolom kiri</button><button data-tb="addcolr">＋ Kolom kanan</button><button data-tb="delcol" class="dng">− Kolom</button><span class="sep"></span>'+
  '<button data-tb="mergeR">Gabung →</button><button data-tb="mergeD">Gabung ↓</button><button data-tb="split">Pisah sel</button><span class="sep"></span>'+
  '<button data-tb="deltbl" class="dng">🗑 Tabel</button><span class="lbl">Shift+klik sel = atur warna/lebar sel · ⤴ Induk = pilih baris/tabel</span>'+
 '</div>';
 document.body.appendChild(bar);
 bar.addEventListener("mousedown",function(e){if(e.target.closest("button"))e.preventDefault();});
 bar.addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b||b.disabled)return;
  if(b.dataset.chipc!==undefined){CHIP.color(b.dataset.chipc);return;}
  if(b.dataset.chip){CHIP[b.dataset.chip]();return;}
  if(b.dataset.pal){openPalette(b.dataset.pal);return;}
  if(b.dataset.act){ACT[b.dataset.act]();return;}
  if(b.dataset.blk){BLK[b.dataset.blk]();return;}
  if(b.dataset.tb){TB[b.dataset.tb]();return;}
  if(b.dataset.hl){setHl(b.dataset.hl);return;}
  if(b.dataset.fg){setFg(b.dataset.fg==="inherit"?"#334155":b.dataset.fg);return;}
  var c=b.dataset.cmd;if(!c)return;
  if(c==="link"){
   var u=prompt("Alamat link (https://…)");if(u===null)return;
   var s=L.safeUrl(u);if(!s){alert("Link tidak valid.");return;}
   fmt(function(){document.execCommand("createLink",false,s);},true);
  }else fmt(function(){document.execCommand("styleWithCSS",false,true);document.execCommand(c,false,null);});
 });
 /* kontrol teks (pakai "change" agar pemilih warna tidak menutup sendiri) */
 var TX={"tx-font":setFont,"tx-size":setSize,"tx-lh":setLh,"tx-fg":setFg,"tx-hl":setHl};
 bar.addEventListener("change",function(e){
  var f=TX[e.target.id];
  if(f){var v=e.target.value;if(v&&v.charAt(0)!=="\u0001")f(v);else syncTx();}
 });
 /* kontrol kartu */
 var CP={
  "cd-bg":function(v){selected.style.backgroundColor=v;},
  "cd-bc":function(v){selected.style.borderColor=v;if(!(parseFloat(getComputedStyle(selected).borderTopWidth)>0)){selected.style.borderWidth="2px";selected.style.borderStyle="solid";}},
  "cd-fg":function(v){selected.style.color=v;},
  "cd-bw":function(v){var n=Number(v);selected.style.borderWidth=n+"px";selected.style.borderStyle=n?"solid":"none";},
  "cd-r":function(v){selected.style.borderRadius=(Number(v)||0)+"px";},
  "cd-p":function(v){var n=(Number(v)||0)+"px";if(/^(TR|THEAD|TBODY|TABLE)$/.test(selected.tagName))Array.prototype.forEach.call(selected.querySelectorAll("td,th"),function(c){c.style.padding=n;});else selected.style.padding=n;},
  "cd-w":function(v){var n=Number(v);if(n>=5&&n<=100)setW(selected,n);},
  "cd-al":function(v){if(!v)return;selected.style.margin=v==="l"?"12px auto 12px 0":(v==="c"?"12px auto":"12px 0 12px auto");},
  "cd-h":function(v){var n=Number(v)||0;if(/^(TR|TD|TH|THEAD|TBODY|TABLE)$/.test(selected.tagName)){selected.style.minHeight="";selected.style.height=n?n+"px":"";} else{selected.style.height="";selected.style.minHeight=n?n+"px":"";}},
  "cd-gap":function(v){selected.style.gap=(Number(v)||0)+"px";},
  "cd-cols":function(v){
   if(!v)return;
   if(v==="0"){selected.style.gridTemplateColumns="";return;}
   if(getComputedStyle(selected).display.indexOf("grid")<0){toast("Elemen ini bukan grid — klik ⤴ Induk untuk memilih wadah kolom");return;}
   selected.style.gridTemplateColumns="repeat("+v+", minmax(0, 1fr))";
  }
 };
 CPX=CP;
 function cp(e){var f=CP[e.target.id];if(!f||!selected)return;f(e.target.value);dirty=true;snapSoon();}
 bar.addEventListener("input",cp);bar.addEventListener("change",cp);
 bar.addEventListener("input",function(e){
  if(!curChip||(e.target.id!=="ch-bg"&&e.target.id!=="ch-fg"))return;
  if(e.target.id==="ch-bg")curChip.style.backgroundColor=e.target.value;else curChip.style.color=e.target.value;
  dirty=true;snapSoon();
 });
}
function hex(c){var m=String(c).match(/[\d.]+/g);if(!m||m.length<3)return"#000000";return"#"+m.slice(0,3).map(function(x){return("0"+Math.round(+x).toString(16)).slice(-2);}).join("");}
function sync(){
 if(!selected)return;
 var cs=getComputedStyle(selected);
 $("cd-bg").value=hex(cs.backgroundColor);$("cd-bc").value=hex(cs.borderTopColor);$("cd-fg").value=hex(cs.color);
 $("cd-bw").value=String(Math.round(parseFloat(cs.borderTopWidth))||0);
 $("cd-r").value=Math.round(parseFloat(cs.borderTopLeftRadius))||0;
 var pc=(selected.tagName==="TR"&&selected.cells[0])?getComputedStyle(selected.cells[0]):cs;$("cd-p").value=Math.round(parseFloat(pc.paddingTop))||0;
 $("cd-w").value=/%$/.test(selected.style.width)?Math.round(parseFloat(selected.style.width)):"";
 $("cd-h").value=parseInt(selected.style.minHeight)||parseInt(selected.style.height)||"";
 $("cd-gap").value=Math.round(parseFloat(cs.columnGap))||"";
 $("cd-cols").value="";$("cd-al").value="";
}

/* ---------- palet warna ---------- */
var PALN={"fg":"Warna teks","hl":"Warna sorot teks","cd-bg":"Warna isi kotak","cd-bc":"Warna garis kotak","cd-fg":"Warna teks di dalam kotak"};
function rgbaOf(s){var m=String(s).match(/[\d.]+/g);if(!m||m.length<3)return null;return {r:+m[0],g:+m[1],b:+m[2],a:m.length>3?parseFloat(m[3]):1};}
function hx(o){return "#"+[o.r,o.g,o.b].map(function(x){return("0"+Math.round(x).toString(16)).slice(-2);}).join("");}
function hslOf(h){
 var r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn,hu=0,s=0;
 if(d){s=d/(1-Math.abs(2*l-1));if(mx===r)hu=((g-b)/d)%6;else if(mx===g)hu=(b-r)/d+2;else hu=(r-g)/d+4;hu*=60;if(hu<0)hu+=360;}
 return {h:hu,s:s,l:l};
}
function sortColors(arr){
 return arr.sort(function(x,y){
  var a=hslOf(x),b=hslOf(y),an=a.s<0.12,bn=b.s<0.12;
  if(an!==bn)return an?-1:1;
  if(an)return b.l-a.l;
  if(Math.abs(a.h-b.h)>6)return a.h-b.h;
  return b.l-a.l;
 });
}
function scanColors(){
 var t={},b={},d={};
 function add(set,v){var o=rgbaOf(v);if(!o||o.a<0.99)return;set[hx(o)]=1;}
 Array.prototype.forEach.call(document.querySelectorAll("main *"),function(el){
  if(el.closest("#lum-bar,.lum-modal,#lum-pal"))return;
  var cs=getComputedStyle(el);
  add(t,cs.color);add(b,cs.backgroundColor);
  if(parseFloat(cs.borderTopWidth)>0)add(d,cs.borderTopColor);
 });
 return {t:sortColors(Object.keys(t)),b:sortColors(Object.keys(b)),d:sortColors(Object.keys(d))};
}
function closePal(){var p=$("lum-pal");if(p)p.remove();}
function palApply(target,c){
 if(target==="fg"){setFg(c);return;}
 if(target==="hl"){setHl(c);return;}
 if(!selected){toast("Klik dulu kartu/kotak yang ingin diwarnai");return;}
 if(CPX&&CPX[target]){CPX[target](c);var inp=$(target);if(inp)inp.value=c;dirty=true;snapSoon();}
}
function openPalette(target){
 var old=$("lum-pal"),same=!!old&&old.dataset.t===target;
 closePal();if(same)return;
 var sc=scanColors(),used;
 if(target==="hl"||target==="cd-bg")used=sc.b;
 else if(target==="cd-bc")used=sc.d.concat(sc.b.filter(function(x){return sc.d.indexOf(x)<0;}));
 else used=sc.t;
 var ps=function(c,t){return '<button type="button" class="ps" data-c="'+c+'" title="'+(t||c)+'" style="background:'+c+'"></button>';};
 var h='<div class="ph"><b>'+PALN[target]+'</b><button type="button" data-pc="x">✕ Tutup</button></div>'+
  '<div class="pl">Dipakai di halaman ini ('+used.length+')</div><div class="pg">'+used.map(function(c){return ps(c);}).join("")+'</div>'+
  '<div class="pl">Hitam, putih &amp; abu-abu (slate)</div><div class="pg">'+NEUTRAL.map(function(c){return ps(c);}).join("")+'</div>';
 FAM.forEach(function(f){h+='<div class="pl">'+f[0]+'</div><div class="pg">'+f[1].map(function(c,i){return ps(c,f[0].toLowerCase()+"-"+SHADES[i]+" "+c);}).join("")+'</div>';});
 var p=document.createElement("div");p.id="lum-pal";p.dataset.t=target;p.innerHTML=h;document.body.appendChild(p);
 var bar=$("lum-bar"),bh=bar?bar.offsetHeight:60;
 p.style.bottom=(bh+22)+"px";p.style.maxHeight=Math.max(140,innerHeight-bh-70)+"px";
 p.addEventListener("mousedown",function(e){if(e.target.closest("button"))e.preventDefault();});
 p.addEventListener("click",function(e){
  e.stopPropagation();
  var b=e.target.closest("button");if(!b)return;
  if(b.dataset.pc){closePal();return;}
  if(b.dataset.c){palApply(target,b.dataset.c);closePal();}
 });
}

/* ---------- pilih & ubah kartu ---------- */
function findBlock(el,sec){
 while(el&&el!==sec){
  var cs=getComputedStyle(el),cls=typeof el.className==="string"?el.className:"";
  var blockish=/^(block|flex|grid|list-item|table)$/.test(cs.display);
  var boxed=/rounded/.test(cls)||parseFloat(cs.borderTopWidth)>0||(cs.backgroundColor!=="rgba(0, 0, 0, 0)"&&cs.backgroundColor!=="transparent");
  if(el.tagName==="TR"||el.tagName==="LI"||(blockish&&boxed))return el;
  el=el.parentElement;
 }
 return null;
}
function hasQuiz(el){return !!el&&(el.id==="quiz-container"||!!el.querySelector("#quiz-container")||!!el.closest("#quiz-container"));}
function select(el){
 if(selected)selected.classList.remove("lum-sel");
 selected=el;if(el){el.classList.add("lum-sel");sync();}
 var r2=$("lum-r2");if(r2)r2.hidden=!el;
}

/* ---------- kotak bernomor (kotak di dalam kotak) ---------- */
function isItem(el){
 if(!el||el.nodeType!==1)return false;
 if(el.classList.contains("kotak-item"))return true;
 return el.classList.contains("flex")&&el.classList.contains("items-start")&&!!el.firstElementChild&&/^\d{1,3}$/.test(el.firstElementChild.textContent.trim());
}
function itemOf(el){
 var sec=el?secOf(el):null;
 while(el&&sec&&el!==sec){if(isItem(el))return el;el=el.parentElement;}
 return null;
}
function curItem(){
 var it=selected?itemOf(selected):null;
 if(it)return it;
 if(savedRange&&secOf(savedRange.startContainer)){var n=savedRange.startContainer;if(n.nodeType===3)n=n.parentNode;return itemOf(n);}
 return null;
}
function renum(parent){
 if(!parent)return;var i=0;
 Array.prototype.forEach.call(parent.children,function(ch){
  if(!isItem(ch))return;i++;
  var b=ch.firstElementChild,old=b.textContent.trim();
  b.textContent=(old.length>1&&old.charAt(0)==="0"&&i<10)?"0"+i:String(i);
 });
}
function itemHTML(n){
 return '<div class="kotak-item bg-slate-50 rounded-xl p-3.5 border border-slate-200 hover:border-emerald-400 transition flex items-start gap-3">'+
  '<span class="kotak-num w-6 h-6 rounded-lg bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">'+n+'</span>'+
  '<div class="flex-grow space-y-1.5"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1">'+
  '<h4 class="font-bold text-slate-900 text-xs md:text-sm">Judul kotak</h4>'+
  '<span class="bg-emerald-100 text-emerald-800 text-[10px] font-semibold px-2 py-0.5 rounded-full w-max">Label</span></div>'+
  '<div class="space-y-1.5 text-xs font-mono-code"><div class="bg-white p-2.5 rounded-lg border border-slate-200">• Tulis contoh di sini…</div></div></div></div>';
}
function mkItem(n,ref){
 var d=document.createElement("div");d.innerHTML=itemHTML(n);var it=d.firstChild;
 if(ref){ /* tiru gaya kotak acuan (warna/garis/sudut) agar serasi */
  var st=ref.getAttribute("style");if(st)it.setAttribute("style",st);
  var rc=(ref.getAttribute("class")||"").replace(/\blum-sel\b/g,"").trim();if(rc)it.setAttribute("class",rc.indexOf("kotak-item")<0?rc+" kotak-item":rc);
  var rb=ref.firstElementChild;if(rb){it.firstElementChild.setAttribute("class",(rb.getAttribute("class")||"").replace(/\blum-sel\b/g,"").trim());var bs=rb.getAttribute("style");if(bs)it.firstElementChild.setAttribute("style",bs);}
 }
 return it;
}
var BLK={
 need:function(){if(!selected){alert("Klik dulu pada kartu atau baris yang ingin diubah (akan muncul garis merah putus-putus).");return false;}return true;},
 dup:function(){if(!BLK.need())return;if(hasQuiz(selected)){toast("Soal kuis digandakan lewat tombol ❓ Soal kuis → ⧉ Gandakan");return;}var c=selected.cloneNode(true);c.classList.remove("lum-sel");selected.after(c);renum(c.parentElement);select(c);snap();toast("Kartu digandakan");},
 up:function(){if(!BLK.need())return;var p=selected.previousElementSibling;if(p){p.before(selected);renum(selected.parentElement);snap();}},
 down:function(){if(!BLK.need())return;var n=selected.nextElementSibling;if(n){n.after(selected);renum(selected.parentElement);snap();}},
 del:function(){if(!BLK.need())return;if(hasQuiz(selected)){toast("Wadah kuis tidak bisa dihapus di sini. Hapus soal lewat tombol ❓ Soal kuis");return;}if(!confirm("Hapus kartu/baris yang dipilih?"))return;var s=selected,pr=s.parentElement;select(null);s.remove();renum(pr);snap();},
 parent:function(){
  if(!BLK.need())return;
  var sec=secOf(selected),p=selected.parentElement;
  if(!p||p===sec||!sec.contains(p)){toast("Sudah di level paling atas");return;}
  select(p);
 },
 rst:function(){if(!BLK.need())return;selected.removeAttribute("style");sync();snap();toast("Gaya buatan editor dihapus");},
 box:function(){
  var n=document.createElement("div");
  n.className="kotak-teks";
  n.setAttribute("style","width:100%;max-width:100%;margin:12px 0;padding:14px;border-width:2px;border-style:solid;border-color:#14b8a6;border-radius:12px;background-color:#f0fdfa;box-sizing:border-box;color:#0f172a");
  n.innerHTML='<p style="margin:0">Tulis teks di dalam kotak ini…</p>';
  if(selected&&selected.classList.contains("kotak-teks"))selected.after(n);else placeBlock(n);
  snap();select(n);n.scrollIntoView({behavior:"smooth",block:"center"});BLK._focus(n.firstChild);
 },

 item:function(){
  var it=curItem(),n;
  if(it){
   n=mkItem(1,it);it.after(n);renum(it.parentElement);
  }else{
   var list=null,ref=selected;
   if(!ref&&savedRange&&secOf(savedRange.startContainer)){ref=savedRange.startContainer;if(ref.nodeType===3)ref=ref.parentNode;}
   if(ref&&ref.closest)list=ref.closest(".kotak-list")||(ref.classList&&ref.classList.contains("kotak-group")?ref.querySelector(".kotak-list"):null);
   if(list&&secOf(list)){n=mkItem(1);list.appendChild(n);renum(list);}
   else{BLK.group();return;}
  }
  snap();select(n);n.scrollIntoView({behavior:"smooth",block:"center"});toast("Kotak bernomor ditambahkan — nomor diurutkan otomatis");
 },
 group:function(){
  var g=document.createElement("div");
  g.className="kotak-group bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3";
  g.innerHTML='<h3 class="text-base font-bold text-slate-900">Judul kelompok kotak</h3><div class="kotak-list space-y-3">'+itemHTML(1)+itemHTML(2)+'</div>';
  if(selected&&selected.classList.contains("kotak-group"))selected.after(g);else placeBlock(g);
  snap();select(g);g.scrollIntoView({behavior:"smooth",block:"center"});toast("Kelompok kotak ditambahkan");
 },
 sample:function(){
  var it=curItem();if(!it){toast("Klik di dalam kotak bernomor dulu");return;}
  var col=it.querySelector(".space-y-1\\.5.text-xs")||it.querySelector(".flex-grow");
  var b=document.createElement("div");b.className="bg-white p-2.5 rounded-lg border border-slate-200";b.textContent="• Tulis contoh di sini…";
  if(!col)return;
  if(col.classList.contains("text-xs"))col.appendChild(b);
  else{var w=document.createElement("div");w.className="space-y-1.5 text-xs font-mono-code";w.appendChild(b);col.appendChild(w);}
  snap();BLK._focus(b);
 },
 text:function(){
  var p=document.createElement("p");p.style.margin="8px 0 0";p.textContent="Tulis teks di sini…";
  if(selected&&!/^(TR|TD|TH|THEAD|TBODY|TABLE)$/.test(selected.tagName)&&!hasQuiz(selected))selected.appendChild(p);
  else placeBlock(p);
  snap();BLK._focus(p);
 },
 _focus:function(el){
  try{var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);}catch(e){}
 },
 note:function(){
  var n=document.createElement("div");
  n.className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs space-y-1";
  n.innerHTML='<div class="font-bold text-slate-900">Judul catatan</div><p class="text-slate-700 leading-relaxed">Tulis isi catatan di sini…</p>';
  if(selected)selected.after(n);
  else{var sec=document.querySelector("main .tab-content:not(.hidden)");var host=sec&&sec.firstElementChild;if(!host)return;host.appendChild(n);}
  snap();n.scrollIntoView({behavior:"smooth",block:"center"});select(n);
 }
};

/* ---------- tabel ---------- */
var curCell=null;
function cellOf(node){
 if(!node)return null;if(node.nodeType===3)node=node.parentNode;
 var c=node.closest&&node.closest("td,th");
 return(c&&secOf(c))?c:null;
}
function setCell(c){curCell=c;var r=$("lum-r3");if(r)r.hidden=!c;}
function gridOf(table){
 var rows=Array.prototype.slice.call(table.rows),g=[],pos=new Map();
 rows.forEach(function(tr,r){
  g[r]=g[r]||[];var c=0;
  Array.prototype.forEach.call(tr.cells,function(cell){
   while(g[r][c])c++;
   var rs=cell.rowSpan||1,cs=cell.colSpan||1;
   for(var i=0;i<rs;i++){g[r+i]=g[r+i]||[];for(var j=0;j<cs;j++)g[r+i][c+j]=cell;}
   pos.set(cell,{r:r,c:c});c+=cs;
  });
 });
 var n=0;g.forEach(function(row){if(row.length>n)n=row.length;});
 return {rows:rows,g:g,pos:pos,ncols:n};
}
function mkCell(tag,ref){
 var c=document.createElement(tag);
 if(ref){
  var cl=(ref.getAttribute("class")||"").replace(/\blum-sel\b/g,"").trim();if(cl)c.setAttribute("class",cl);
  var st=ref.getAttribute("style");if(st)c.setAttribute("style",st);
 }
 c.innerHTML="<br>";return c;
}
function joinCells(a,b){if(b.textContent.trim())a.innerHTML=(a.textContent.trim()?a.innerHTML+" ":"")+b.innerHTML;}
function placeBlock(node){
 var ref=selected;
 if(ref&&/^(TR|TD|TH|LI|THEAD|TBODY|TFOOT)$/.test(ref.tagName))ref=ref.closest("table,ul,ol");
 if(!ref&&savedRange&&secOf(savedRange.startContainer)){
  var n=savedRange.startContainer;if(n.nodeType===3)n=n.parentNode;
  ref=n.closest("table")||null;
  if(!ref){for(var p=n;p&&!(p.classList&&p.classList.contains("tab-content"));p=p.parentElement){if(/^(P|H[1-6]|UL|OL|BLOCKQUOTE|PRE|DIV)$/.test(p.tagName)){ref=p;break;}}}
 }
 if(ref&&ref.parentNode){ref.after(node);return;}
 var sec=document.querySelector("main .tab-content:not(.hidden)");
 var host=sec&&(sec.firstElementChild||sec);if(host)host.appendChild(node);
}
var TB={
 need:function(){
  if(!curCell||!curCell.isConnected){toast("Klik di dalam sel tabel dulu");return null;}
  var t=curCell.closest("table");if(!t)return null;
  var G=gridOf(t);return {t:t,G:G,p:G.pos.get(curCell),cell:curCell};
 },
 new:function(){
  var v=prompt("Ukuran tabel: baris,kolom (mis. 4,3). Baris pertama menjadi judul kolom.","4,3");if(v===null)return;
  var m=String(v).match(/^\s*(\d{1,2})\s*[,x×]\s*(\d{1,2})\s*$/);
  if(!m||+m[1]<1||+m[2]<1||+m[1]>30||+m[2]>12){alert("Format: baris,kolom — mis. 4,3 (maksimal 30 baris dan 12 kolom).");return;}
  var R=+m[1],C=+m[2],t=document.createElement("table"),tb=document.createElement("tbody");
  t.style.width="100%";t.style.borderCollapse="collapse";
  for(var i=0;i<R;i++){
   var tr=document.createElement("tr");
   for(var j=0;j<C;j++){
    var td=document.createElement(i===0?"th":"td"),s=td.style;
    s.borderWidth="1px";s.borderStyle="solid";s.borderColor="#cbd5e1";s.padding="8px";s.textAlign="left";
    if(i===0){s.backgroundColor="#f1f5f9";s.fontWeight="700";}
    td.textContent=i===0?"Judul "+(j+1):"Isi";tr.appendChild(td);
   }
   tb.appendChild(tr);
  }
  t.appendChild(tb);placeBlock(t);
  setCell(t.rows[1]?t.rows[1].cells[0]:t.rows[0].cells[0]);snap();
  t.scrollIntoView({behavior:"smooth",block:"center"});
 },
 addrow:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,e=x.p.r+(x.cell.rowSpan||1)-1,ref=G.rows[e],seen=new Set(),tr=document.createElement("tr"),k=0;
  var inHead=ref.parentNode.tagName==="THEAD",tb=x.t.tBodies[0],srcRow=inHead&&tb&&tb.rows[0]?tb.rows[0]:null;
  for(var c=0;c<G.ncols;c++){
   var cell=G.g[e][c];if(!cell||seen.has(cell))continue;seen.add(cell);
   var pp=G.pos.get(cell),end=pp.r+(cell.rowSpan||1)-1;
   if(end>e){cell.rowSpan=(cell.rowSpan||1)+1;continue;}
   var src=inHead?(srcRow?srcRow.cells[k]:null):cell;
   var nc=mkCell(inHead?"td":cell.tagName.toLowerCase(),src);
   if((cell.colSpan||1)>1)nc.colSpan=cell.colSpan;
   tr.appendChild(nc);k++;
  }
  if(inHead){
   if(!tb){tb=document.createElement("tbody");x.t.appendChild(tb);}
   tb.insertBefore(tr,tb.firstChild);
  }else ref.after(tr);
  snap();
 },
 delrow:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,r=x.p.r;
  if(G.rows.length<=1){TB.deltbl();return;}
  var tr=G.rows[r];
  if(Array.prototype.some.call(tr.cells,function(c){return (c.rowSpan||1)>1;})){toast("Baris ini punya sel gabungan ke bawah. Pisahkan selnya dulu.");return;}
  var seen=new Set();
  for(var c=0;c<G.ncols;c++){
   var cell=G.g[r][c];if(!cell||seen.has(cell))continue;seen.add(cell);
   if(G.pos.get(cell).r<r){cell.rowSpan=(cell.rowSpan||1)-1;if(cell.rowSpan===1)cell.removeAttribute("rowspan");}
  }
  tr.remove();setCell(null);snap();
 },
 addcolr:function(){TB._col(true);},
 addcoll:function(){TB._col(false);},
 _col:function(after){
  var x=TB.need();if(!x)return;
  var G=x.G,e=after?x.p.c+(x.cell.colSpan||1)-1:x.p.c-1,seen=new Set();
  G.rows.forEach(function(tr,r){
   var cur=e>=0?G.g[r][e]:null,nxt=G.g[r][e+1];
   if(cur&&nxt&&cur===nxt){if(!seen.has(cur)){cur.colSpan=(cur.colSpan||1)+1;seen.add(cur);}return;}
   var refCell=cur||nxt||x.cell,nc=mkCell(refCell.tagName.toLowerCase(),refCell),last=null;
   Array.prototype.forEach.call(tr.cells,function(cell){if(G.pos.get(cell).c<=e)last=cell;});
   if(last)last.after(nc);else tr.insertBefore(nc,tr.firstChild);
  });
  snap();
 },
 delcol:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,c=x.p.c;
  if(G.ncols<=1){TB.deltbl();return;}
  var seen=new Set();
  G.rows.forEach(function(tr,r){
   var cell=G.g[r][c];if(!cell||seen.has(cell))return;seen.add(cell);
   if((cell.colSpan||1)>1){cell.colSpan=cell.colSpan-1;if(cell.colSpan===1)cell.removeAttribute("colspan");}
   else cell.remove();
  });
  setCell(null);snap();
 },
 mergeR:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,r=x.p.r,c=x.p.c,cs=x.cell.colSpan||1,rs=x.cell.rowSpan||1,b=G.g[r]&&G.g[r][c+cs];
  if(!b){toast("Tidak ada sel di sebelah kanan");return;}
  var bp=G.pos.get(b);
  if(bp.r!==r||bp.c!==c+cs||(b.rowSpan||1)!==rs){toast("Sel di kanan tidak sejajar, tidak bisa digabung");return;}
  x.cell.colSpan=cs+(b.colSpan||1);joinCells(x.cell,b);b.remove();snap();
 },
 mergeD:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,r=x.p.r,c=x.p.c,cs=x.cell.colSpan||1,rs=x.cell.rowSpan||1,b=G.g[r+rs]&&G.g[r+rs][c];
  if(!b){toast("Tidak ada sel di bawahnya");return;}
  var bp=G.pos.get(b);
  if(bp.r!==r+rs||bp.c!==c||(b.colSpan||1)!==cs){toast("Sel di bawah tidak sejajar, tidak bisa digabung");return;}
  x.cell.rowSpan=rs+(b.rowSpan||1);joinCells(x.cell,b);b.remove();snap();
 },
 split:function(){
  var x=TB.need();if(!x)return;
  var G=x.G,r=x.p.r,c=x.p.c,cs=x.cell.colSpan||1,rs=x.cell.rowSpan||1;
  if(cs===1&&rs===1){toast("Sel ini tidak sedang digabung");return;}
  x.cell.removeAttribute("colspan");x.cell.removeAttribute("rowspan");
  for(var i=0;i<rs;i++){
   var tr=G.rows[r+i];if(!tr)continue;
   var prev=null;
   if(i===0)prev=x.cell;
   else Array.prototype.forEach.call(tr.cells,function(cell){if(G.pos.get(cell).c<c)prev=cell;});
   for(var j=(i===0?1:0);j<cs;j++){
    var nc=mkCell(x.cell.tagName.toLowerCase(),x.cell);
    if(prev)prev.after(nc);else tr.insertBefore(nc,tr.firstChild);
    prev=nc;
   }
  }
  snap();
 },
 deltbl:function(){
  var x=TB.need();if(!x)return;
  if(!confirm("Hapus seluruh tabel ini?"))return;
  select(null);x.t.remove();setCell(null);snap();
 }
};

/* ---------- chip mengambang ---------- */
var curChip=null;
var CHIPC=[["fc-n","#ccfbf1","Teal"],["fc-pr","#cffafe","Cyan"],["fc-v","#e0e7ff","Indigo"],["fc-aj","#dcfce7","Hijau"],["fc-av","#fef3c7","Kuning"],["fc-cj","#ffedd5","Oranye"],["fc-pp","#fce7f3","Pink"],["fc-ij","#ede9fe","Ungu"]];
function chipOf(node){if(!node)return null;if(node.nodeType===3)node=node.parentNode;var c=node.closest&&node.closest(".fchip");return(c&&secOf(c))?c:null;}
function setChip(c){
 curChip=c;var r=$("lum-r4");if(r)r.hidden=!c;
 if(c&&$("ch-bg")){var cs=getComputedStyle(c);$("ch-bg").value=hex(cs.backgroundColor);$("ch-fg").value=hex(cs.color);}
}
var CHIP={
 add:function(){
  var c=(curChip&&curChip.isConnected)?curChip:null,n=document.createElement("span"),cls;
  if(c){var m=(c.getAttribute("class")||"").match(/\bfc-[a-z]+\b/);cls=m?m[0]:"fc-n";}
  else cls=CHIPC[Math.floor(Math.random()*CHIPC.length)][0];
  n.className="fchip "+cls+" d"+(1+Math.floor(Math.random()*8));
  n.textContent="teks baru";
  if(c)c.after(document.createTextNode(" "),n);
  else{
   var any=null,sec0=null;
   if(savedRange&&secOf(savedRange.startContainer))sec0=secOf(savedRange.startContainer);
   if(!sec0)sec0=document.querySelector("main .tab-content:not(.hidden)");
   any=sec0&&sec0.querySelector(".fchip");
   if(any)any.parentNode.appendChild(n);
   else{
    var hero=sec0&&sec0.querySelector(".hero");
    if(!hero){toast("Halaman ini belum punya kotak hero. Letakkan kursor di bagian atas penjelasan dulu.");return;}
    var host=hero.querySelector(".relative")||hero,row=document.createElement("div");
    row.className="flex flex-wrap gap-2 pt-1";row.appendChild(n);host.appendChild(row);
   }
  }
  snap();BLK._focus(n);setChip(n);n.scrollIntoView({behavior:"smooth",block:"center"});
 },
 dup:function(){if(!curChip)return;var n=curChip.cloneNode(true);curChip.after(document.createTextNode(" "),n);snap();setChip(n);},
 del:function(){if(!curChip)return;var c=curChip;setChip(null);c.remove();snap();},
 color:function(cls){
  if(!curChip)return;
  Array.prototype.slice.call(curChip.classList).forEach(function(k){if(/^fc-/.test(k))curChip.classList.remove(k);});
  if(cls)curChip.classList.add(cls);
  curChip.style.removeProperty("background-color");curChip.style.removeProperty("color");
  if(!curChip.getAttribute("style"))curChip.removeAttribute("style");
  setChip(curChip);snap();
 },
 reset:function(){
  if(!curChip)return;
  curChip.style.removeProperty("background-color");curChip.style.removeProperty("color");
  if(!curChip.getAttribute("style"))curChip.removeAttribute("style");
  setChip(curChip);snap();
 }
};
BLK.chip=function(){CHIP.add();};

/* ---------- editor soal interaktif ---------- */
function wLabel(rec){
 var p=document.getElementById(rec.id),tab="";
 while(p&&!(p.id&&/^w-/.test(p.id)))p=p.parentElement;
 if(p){var b=document.getElementById("tab-"+p.id.slice(2)),sp=b&&b.querySelector("span");if(sp)tab=sp.textContent.trim();}
 var t=dec(String(rec.cfg.title||rec.id).replace(/<[^>]*>/g,"")).trim();
 return(tab?tab+" · ":"")+t;
}
/* tombol "✏️ Edit latihan" di tiap kotak latihan (hanya mode edit); dipasang ulang setelah latihan digambar ulang */
function wBadges(){
 if(!editing)return;
 WREG.forEach(function(rec,i){
  var root=document.getElementById(rec.id),card=root&&root.querySelector(".wcard");
  if(!card||card.querySelector(".lum-wedit"))return;
  var b=document.createElement("button");b.type="button";b.className="lum-wedit";b.textContent="✏️ Edit latihan";b.title="Edit judul, soal, pilihan, dan pembahasan latihan ini";
  b.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();widgetModal(i);});
  card.appendChild(b);
 });
}
function widgetModal(start){
 if(!WREG.length){alert("Halaman ini tidak punya latihan interaktif yang bisa diedit.");return;}
 var MAXO=6,cur=(typeof start==="number"&&start>=0&&start<WREG.length)?start:0,data=WREG.map(function(r){return wSnap(r.cfg);});
 var m=modal('<h3>🎯 Soal interaktif</h3><div class="fld"><div class="fl">Pilih latihan</div><select id="lw-sel"></select></div><div id="lw-body"></div><p class="lum-err" id="lw-err" style="display:none"></p><div style="display:flex;gap:8px;flex-wrap:wrap;position:sticky;bottom:-20px;background:#fff;margin:6px -20px -20px;padding:10px 20px"><button class="b" id="lw-save" type="button">Simpan semua</button><button class="b s" id="lw-rst" type="button" title="Kembalikan latihan yang sedang dibuka ke isi asli halaman">↺ Asli (latihan ini)</button><button class="b s" id="lw-cancel" type="button">Batal</button></div>');
 m.firstChild.style.maxWidth="860px";
 var card=m.firstChild,sel=m.querySelector("#lw-sel"),body=m.querySelector("#lw-body"),err=m.querySelector("#lw-err");
 function opts(){sel.innerHTML=WREG.map(function(r,i){return '<option value="'+i+'">'+(i+1)+". "+esc(wLabel(r))+" ("+data[i].items.length+" soal)</option>";}).join("");sel.value=String(cur);}
 function blank(rec,d){
  if(wKind(rec)==="pick")return {s:"",why:""};
  var x={s:"",o:["","","",""],a:0,why:""};if(d.cats)x.c=d.cats[0][0];return x;
 }
 var FTC=["#dc2626","#ea580c","#d97706","#16a34a","#0d9488","#2563eb","#7c3aed","#db2777","#334155"],FHL=["#fff3a3","#c9f2d9","#ffd3de","#cfe3ff","#ffdcb0","#e9d5ff","#cffafe","#e2e8f0"],
  FKS=[["nn","Noun / subject"],["vb","Verb"],["pp","Preposisi"],["cj","Konjungsi"],["ob","Objek"],["gn","✓ Benar (hijau)"],["rm","✗ Salah (coret merah)"],["sx","Frasa dicoret abu-abu"]];
 function fm(label){
  return '<div class="fl"><span>'+label+'</span></div><div class="ftools">'+
   '<button class="b s" type="button" data-fm="b" title="Tebal"><b>B</b></button><button class="b s" type="button" data-fm="i" title="Miring"><i>I</i></button><button class="b s" type="button" data-fm="u" title="Garis bawah"><u>U</u></button><button class="b s" type="button" data-fm="s" title="Coret"><s>S</s></button>'+
   '<span class="tl">Warna</span>'+FTC.map(function(c){return '<button type="button" class="sw2" data-fc="'+c+'" style="background:'+c+'" title="Warna huruf '+c+'"></button>';}).join("")+'<input type="color" data-fcc value="#dc2626" title="Warna huruf bebas (pilih lalu tutup)">'+
   '<span class="tl">Sorot</span>'+FHL.map(function(c){return '<button type="button" class="sw2 h" data-fh="'+c+'" style="background:'+c+'" title="Sorot '+c+'"></button>';}).join("")+'<input type="color" data-fhc value="#fff3a3" title="Warna sorot bebas (pilih lalu tutup)">'+
   '<select data-fk title="Tanda tata bahasa (gaya bawaan halaman)"><option value="">Tanda gramatika…</option>'+FKS.map(function(k){return '<option value="'+k[0]+'">'+k[1]+'</option>';}).join("")+'</select>'+
   '<button class="b s" type="button" data-fx title="Hapus semua format pada kata yang diblok">✕ Format</button></div>';
 }
 function wrapSel(ta,open,close){
  var s0=ta.selectionStart,e0=ta.selectionEnd;
  if(s0===e0){toast("Blok kata di kotak dulu, lalu pilih formatnya");return;}
  ta.setRangeText(open+ta.value.slice(s0,e0)+close,s0,e0,"end");ta.focus();ta.dispatchEvent(new Event("input",{bubbles:true}));
 }
 function pv(f){var ta=f.querySelector("textarea,input[type=text]"),bx=f.querySelector(".lw-pv");if(ta&&bx)bx.innerHTML=L.sanitizeRich(ta.value);}
 function fmTarget(el){var f=el.closest(".fld");return f?f.querySelector("textarea,input[type=text]"):null;}
 function itemCard(rec,d,it,i){
  var kind=wKind(rec),h='<div class="lum-q lw-it"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>Soal '+(i+1)+'</b><span style="display:flex;gap:6px"><button class="b s" type="button" data-wdup="'+i+'" title="Gandakan">⧉</button><button class="b s" type="button" data-wup="'+i+'">↑</button><button class="b s" type="button" data-wdn="'+i+'">↓</button><button class="b d" type="button" data-wdel="'+i+'">Hapus</button></span></div>';
  if(kind==="pick"){
   h+='<div class="fld"><div class="fl"><span>Kalimat — apit jawaban yang benar dengan [[ dan ]]  (contoh: To the students, the [[exam]] was difficult.)</span></div><textarea class="i-s" rows="2">'+esc(it.s)+'</textarea></div>';
  }else{
   h+='<div class="fld">'+fm("Soal — tulis ____ (empat garis bawah) untuk titik kosong")+'<textarea class="i-s" rows="2">'+esc(it.s)+'</textarea></div>';
   h+='<div class="fl" style="margin-bottom:4px"><span>Pilihan (bulatan = jawaban benar)</span></div>';
   h+=it.o.map(function(t,j){return '<div class="lum-opt"><input type="radio" name="wa'+i+'" '+(it.a===j?"checked":"")+'><b style="width:16px">'+"ABCDEF"[j]+'</b><input type="text" class="lw-o" value="'+esc(t)+'"><button class="b s" type="button" data-wod="'+i+','+j+'" title="Hapus pilihan">✕</button></div>';}).join("");
   if(it.o.length<MAXO)h+='<button class="b s" type="button" data-woa="'+i+'" style="margin:2px 0 10px">＋ Pilihan</button>';
   if(d.cats)h+='<div class="fld"><div class="fl"><span>Kategori</span></div><select class="i-c">'+d.cats.map(function(c){return '<option value="'+esc(c[0])+'"'+(it.c===c[0]?" selected":"")+'>'+esc(c[1])+'</option>';}).join("")+'</select></div>';
  }
  h+='<div class="fld">'+fm("Pembahasan")+'<textarea class="i-why" rows="3">'+esc(it.why)+'</textarea></div></div>';
  return h;
 }
 function draw(){
  var st=card.scrollTop,rec=WREG[cur],d=data[cur],kind=wKind(rec),h="";
  h+='<div class="fld">'+fm("Judul latihan")+'<input type="text" class="w-title" value="'+esc(d.title)+'"></div>';
  h+='<div class="fld">'+fm("Petunjuk di bawah judul")+'<textarea class="w-sub" rows="2">'+esc(d.sub)+'</textarea></div>';
  if(kind==="pick")h+='<div class="fld"><div class="fl"><span>Perintah sebelum menjawab</span></div><input type="text" class="w-prompt" value="'+esc(d.prompt||"")+'"></div>';
  if(d.cats)h+='<div class="fl" style="margin-bottom:4px"><span>Nama kategori (tombol filter)</span></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'+d.cats.map(function(c,i){return '<input type="text" class="w-cat" data-i="'+i+'" value="'+esc(c[1])+'" style="width:150px">';}).join("")+'</div>';
  h+='<div style="font-weight:800;margin:6px 0">Daftar soal ('+d.items.length+')</div>';
  h+=d.items.map(function(it,i){return itemCard(rec,d,it,i);}).join("");
  h+='<button class="b s" type="button" data-wadd>＋ Soal baru</button>';
  body.innerHTML=h;
  Array.prototype.forEach.call(body.querySelectorAll(".fld"),function(f){if(f.querySelector(".ftools")){var bx=document.createElement("div");bx.className="lw-pv";f.appendChild(bx);pv(f);}});
  opts();card.scrollTop=st;
 }
 function pull(){
  if(!body.firstChild)return;
  var d=data[cur],g=function(q){var e=body.querySelector(q);return e?e.value:null;};
  d.title=g(".w-title");d.sub=g(".w-sub");var pr=g(".w-prompt");if(pr!==null)d.prompt=pr;
  Array.prototype.forEach.call(body.querySelectorAll(".w-cat"),function(e){d.cats[+e.dataset.i][1]=e.value;});
  Array.prototype.forEach.call(body.querySelectorAll(".lw-it"),function(c,i){
   var it=d.items[i];if(!it)return;
   it.s=c.querySelector(".i-s").value;it.why=c.querySelector(".i-why").value;
   if(Array.isArray(it.o)){
    var ts=c.querySelectorAll(".lw-o"),rs=c.querySelectorAll("input[type=radio]");
    it.o=Array.prototype.map.call(ts,function(e){return e.value;});
    it.a=0;Array.prototype.forEach.call(rs,function(r,j){if(r.checked)it.a=j;});
    var cs=c.querySelector(".i-c");if(cs)it.c=cs.value;
   }
  });
 }
 function check(){
  for(var w=0;w<data.length;w++){
   var d=data[w],rec=WREG[w],kind=wKind(rec),pre=wLabel(rec)+" — ";
   if(!String(d.title).trim())return {w:w,msg:pre+"judul latihan belum diisi."};
   if(!d.items.length)return {w:w,msg:pre+"minimal satu soal."};
   for(var i=0;i<d.items.length;i++){
    var it=d.items[i],at=pre+"soal "+(i+1)+": ";
    if(!String(it.s).trim())return {w:w,msg:at+"kalimat/soal belum diisi."};
    if(kind==="pick"){
     var o=(it.s.match(/\[\[/g)||[]).length,c=(it.s.match(/\]\]/g)||[]).length;
     if(o<1||o!==c||!/\[\[[^\[\]]+\]\]/.test(it.s))return {w:w,msg:at+"apit bagian jawaban yang benar dengan [[ dan ]] (mis. the [[exam]] was)."};
     if(/\[\[\s|\s\]\]/.test(it.s))return {w:w,msg:at+"jangan ada spasi tepat setelah [[ atau sebelum ]]."};
    }else{
     if(it.o.length<2||it.o.some(function(t){return !String(t).trim();}))return {w:w,msg:at+"isi semua pilihan (minimal dua)."};
    }
   }
  }
  return null;
 }
 sel.onchange=function(){pull();cur=+sel.value;err.style.display="none";draw();};
 body.addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b)return;
  var ft=fmTarget(b);
  if(b.dataset.fm&&ft){var t=b.dataset.fm;wrapSel(ft,"<"+t+">","</"+t+">");return;}
  if(b.dataset.fc&&ft){wrapSel(ft,'<span style="color:'+b.dataset.fc+'">',"</span>");return;}
  if(b.dataset.fh&&ft){wrapSel(ft,'<span style="background-color:'+b.dataset.fh+';padding:0 3px;border-radius:3px">',"</span>");return;}
  if(b.hasAttribute("data-fx")&&ft){
   var a0=ft.selectionStart,a1=ft.selectionEnd;
   if(a0===a1){toast("Blok kata di kotak dulu");return;}
   ft.setRangeText(ft.value.slice(a0,a1).replace(/<[^>]*>/g,""),a0,a1,"select");ft.focus();ft.dispatchEvent(new Event("input",{bubbles:true}));return;
  }
  pull();var d=data[cur],rec=WREG[cur],i;
  if(b.hasAttribute("data-wadd")){d.items.push(blank(rec,d));draw();var l=body.querySelectorAll(".lw-it");if(l.length)l[l.length-1].scrollIntoView({block:"center"});return;}
  if(b.dataset.wdel!==undefined){if(d.items.length<=1){alert("Minimal harus ada satu soal.");return;}if(confirm("Hapus soal ini?")){d.items.splice(+b.dataset.wdel,1);draw();}return;}
  if(b.dataset.wdup!==undefined){i=+b.dataset.wdup;d.items.splice(i+1,0,wClone(d.items[i]));draw();body.querySelectorAll(".lw-it")[i+1].scrollIntoView({block:"center"});return;}
  if(b.dataset.wup!==undefined){i=+b.dataset.wup;if(i>0){var t=d.items[i];d.items[i]=d.items[i-1];d.items[i-1]=t;draw();}return;}
  if(b.dataset.wdn!==undefined){i=+b.dataset.wdn;if(i<d.items.length-1){var t2=d.items[i];d.items[i]=d.items[i+1];d.items[i+1]=t2;draw();}return;}
  if(b.dataset.wod){var pr=b.dataset.wod.split(",").map(Number),it=d.items[pr[0]];if(it.o.length<=2){alert("Minimal dua pilihan.");return;}it.o.splice(pr[1],1);if(it.a===pr[1])it.a=0;else if(it.a>pr[1])it.a--;draw();return;}
  if(b.dataset.woa!==undefined){var it2=d.items[+b.dataset.woa];if(it2.o.length<MAXO){it2.o.push("");draw();}}
 });
body.addEventListener("input",function(e){var f=e.target.closest(".fld");if(f&&f.querySelector(".lw-pv"))pv(f);});
 body.addEventListener("change",function(e){
  var el=e.target,ft=fmTarget(el);if(!ft)return;
  if(el.hasAttribute("data-fcc"))wrapSel(ft,'<span style="color:'+el.value+'">',"</span>");
  else if(el.hasAttribute("data-fhc"))wrapSel(ft,'<span style="background-color:'+el.value+';padding:0 3px;border-radius:3px">',"</span>");
  else if(el.hasAttribute("data-fk")){if(el.value)wrapSel(ft,'<span class="'+el.value+'">',"</span>");el.value="";}
 });
 m.querySelector("#lw-cancel").onclick=function(){m.remove();};
 m.querySelector("#lw-rst").onclick=function(){
  if(!confirm("Kembalikan latihan ini ke isi asli halaman? (Berlaku setelah menekan Simpan semua.)"))return;
  data[cur]=wClone(WREG[cur].orig);draw();
 };
 m.querySelector("#lw-save").onclick=function(){
  pull();var bad=check();
  if(bad){cur=bad.w;draw();err.textContent=bad.msg;err.style.display="block";return;}
  var ok=persist(function(base){
   var e=ensureEntry(base);e.widgets=e.widgets||{};
   WREG.forEach(function(rec,i){
    if(JSON.stringify(data[i])===JSON.stringify(rec.orig))delete e.widgets[rec.id];
    else e.widgets[rec.id]=wNorm(data[i],rec);
   });
   e.updated=Date.now();
  });
  if(!ok)return;
  wApplyAll();m.remove();toast("Soal interaktif tersimpan ✓ — unduh lumina-data.json di Content Manager untuk dipublikasikan");
 };
 draw();
}

/* ---------- simpan, kuis, keluar ---------- */
function latestBase(){return L.loadLocal()||cms;}
function persist(mutate){
 var base=latestBase();mutate(base);
 if(!L.save(base)){alert("Gagal menyimpan: penyimpanan browser penuh atau diblokir.");return false;}
 cms=base;return true;
}
function ensureEntry(base){if(!base.skills[PID])base.skills[PID]={title:"",sections:{},quiz:null,updated:0};return base.skills[PID];}
function saveAll(){
 var out={};
 sections().forEach(function(sec){
  var c=sec.cloneNode(true);
  c.removeAttribute("contenteditable");
  Array.prototype.forEach.call(c.querySelectorAll("[contenteditable]"),function(x){x.removeAttribute("contenteditable");});
  Array.prototype.forEach.call(c.querySelectorAll(".lum-sel"),function(x){x.classList.remove("lum-sel");});
  var qc=c.querySelector("#quiz-container");if(qc)qc.innerHTML="";
  out[sec.id]=L.sanitizeRich(c.innerHTML);
 });
 var h1=document.querySelector("header h1");
 var ok=persist(function(base){var e=ensureEntry(base);e.sections=out;e.title=h1?h1.textContent.trim():"";e.updated=Date.now();});
 if(ok){dirty=false;toast("Tersimpan ✓ — unduh lumina-data.json di Content Manager untuk dipublikasikan");}
}
function quizModal(){
 if(typeof quizQuestions==="undefined"){alert("Halaman ini tidak memiliki kuis.");return;}
 var data=quizQuestions.map(function(q){return {q:dec(q.question),e:dec(q.explanation),o:q.options.map(function(o){return {t:dec(o.text),c:!!o.isCorrect};})};});
 var m=modal('<h3>❓ Soal kuis</h3><div id="lum-ql"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="b s" id="lum-qa" type="button">＋ Soal baru</button><button class="b" id="lum-qs" type="button">Simpan soal</button><button class="b s" id="lum-qc" type="button">Batal</button></div><p class="lum-err" id="lum-qe" style="display:none;margin-top:10px"></p>');
 var list=m.querySelector("#lum-ql");
 function sync2(){
  Array.prototype.forEach.call(list.querySelectorAll(".lum-q"),function(card,i){
   data[i].q=card.querySelector(".q").value;data[i].e=card.querySelector(".e").value;
   Array.prototype.forEach.call(card.querySelectorAll(".lum-opt"),function(row,j){data[i].o[j].t=row.querySelector("input[type=text]").value;data[i].o[j].c=row.querySelector("input[type=radio]").checked;});
  });
 }
 function draw(){
  list.innerHTML=data.map(function(q,i){
   return '<div class="lum-q"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>Soal '+(i+1)+'</b><span style="display:flex;gap:6px"><button class="b s" type="button" data-dup="'+i+'">⧉ Gandakan</button><button class="b s" type="button" data-up="'+i+'">↑</button><button class="b s" type="button" data-dn="'+i+'">↓</button><button class="b d" type="button" data-del="'+i+'">Hapus</button></span></div>'+
   '<label>Pertanyaan<textarea class="q" rows="2">'+esc(q.q)+'</textarea></label>'+
   '<div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:4px">Pilihan (pilih bulatan untuk jawaban benar)</div>'+
   q.o.map(function(o,j){return '<div class="lum-opt"><input type="radio" name="c'+i+'" '+(o.c?"checked":"")+'><b style="width:16px">'+"ABCDEF"[j]+'</b><input type="text" value="'+esc(o.t)+'"></div>';}).join("")+
   '<label style="margin-top:8px">Pembahasan<textarea class="e" rows="3">'+esc(q.e)+'</textarea></label></div>';
  }).join("")||'<p style="color:#64748b;font-size:13px">Belum ada soal.</p>';
 }
 draw();
 list.addEventListener("click",function(e){
  var b=e.target.closest("[data-del],[data-dup],[data-up],[data-dn]");if(!b)return;
  sync2();
  if(b.dataset.del!==undefined){if(confirm("Hapus soal ini?")){data.splice(Number(b.dataset.del),1);draw();}return;}
  if(b.dataset.dup!==undefined){var i=Number(b.dataset.dup),c=JSON.parse(JSON.stringify(data[i]));data.splice(i+1,0,c);draw();list.children[i+1].scrollIntoView({block:"center"});return;}
  if(b.dataset.up!==undefined){var u=Number(b.dataset.up);if(u>0){var t=data[u];data[u]=data[u-1];data[u-1]=t;draw();}return;}
  if(b.dataset.dn!==undefined){var n=Number(b.dataset.dn);if(n<data.length-1){var t2=data[n];data[n]=data[n+1];data[n+1]=t2;draw();}}
 });
 m.querySelector("#lum-qa").onclick=function(){sync2();data.push({q:"",e:"",o:[0,1,2,3].map(function(j){return {t:"",c:j===0};})});draw();list.lastElementChild.scrollIntoView();};
 m.querySelector("#lum-qc").onclick=function(){m.remove();};
 m.querySelector("#lum-qs").onclick=function(){
  sync2();var er=m.querySelector("#lum-qe");
  for(var i=0;i<data.length;i++){
   var q=data[i];
   if(!q.q.trim()||!q.e.trim()||q.o.some(function(o){return !o.t.trim();})||!q.o.some(function(o){return o.c;})){er.textContent="Soal "+(i+1)+": lengkapi pertanyaan, semua pilihan, pembahasan, dan pilih jawaban benar.";er.style.display="block";return;}
  }
  var store=data.map(function(q,i){return {id:i+1,question:esc(q.q.trim()),explanation:esc(q.e.trim()),options:q.o.map(function(o){return {text:esc(o.t.trim()),isCorrect:o.c};})};});
  var ok=persist(function(base){var e=ensureEntry(base);e.quiz=store;e.updated=Date.now();});
  if(!ok)return;
  quizQuestions.length=0;store.forEach(function(q,i){quizQuestions.push(cleanQ(q,i));});
  if(typeof userAnswers!=="undefined")Object.keys(userAnswers).forEach(function(k){delete userAnswers[k];});
  renderQuiz();setScoreText();m.remove();toast("Soal kuis tersimpan ✓");
 };
}

/* ---------- tampilan HP: toolbar rendah, tidak menabrak menu seleksi bawaan & keyboard ---------- */
var mq=window.matchMedia?window.matchMedia("(max-width:700px),(pointer:coarse) and (max-width:1100px)"):{matches:false};
function fitBar(){
 var b=$("lum-bar");if(!b)return;
 document.body.style.paddingBottom=mq.matches?(b.offsetHeight+110)+"px":"";
}
function lift(){ /* naikkan toolbar saat keyboard layar muncul */
 var b=$("lum-bar");if(!b||!window.visualViewport||!mq.matches){if(b)b.style.bottom="";return;}
 var v=window.visualViewport,off=Math.max(0,window.innerHeight-v.height-v.offsetTop);
 b.style.bottom=off+"px";
}
var selT=null;
function keepSelVisible(){ /* seleksi teks jangan tertutup toolbar / header: gulirkan ke area tengah */
 clearTimeout(selT);
 selT=setTimeout(function(){
  if(!editing||!mq.matches)return;
  var s=getSelection();if(!s.rangeCount||s.isCollapsed||!secOf(s.anchorNode))return;
  var b=$("lum-bar"),r=s.getRangeAt(0).getBoundingClientRect(),vh=(window.visualViewport?window.visualViewport.height:innerHeight);
  var bot=vh-(b?b.offsetHeight:0)-70,top=150;
  if(r.bottom>bot)window.scrollBy(0,Math.min(r.bottom-bot,vh));
  else if(r.top<top)window.scrollBy(0,-Math.min(top-r.top,vh));
 },450);
}
var ACT={
 undo:function(){step(-1);},redo:function(){step(1);},
 fold:function(){var b=$("lum-bar");if(!b)return;var f=b.classList.toggle("fold"),x=$("lum-foldb");x.textContent=f?"▴":"▾";x.title=x.ariaLabel=f?"Buka toolbar":"Kecilkan toolbar";if(f){var p=$("lum-pal");if(p)p.remove();}fitBar();},
 save:saveAll,quiz:quizModal,wid:function(){widgetModal();},
 reset:function(){
  if(!confirm("Kembalikan halaman ini ke tampilan asli? Semua hasil edit halaman ini akan hilang."))return;
  if(persist(function(base){delete base.skills[PID];}))location.href=location.pathname;
 },
 exit:function(){
  if(dirty&&!confirm("Ada perubahan yang belum disimpan. Keluar tanpa menyimpan?"))return;
  location.href=location.pathname;
 }
};

/* ---------- mode edit ---------- */
function enterEdit(){
 if(editing)return;editing=true;
 var fab=document.querySelector(".lum-fab");if(fab)fab.remove();
 document.body.classList.add("lum-edit");
 sections().forEach(function(s){s.contentEditable="true";});
 var qc=document.getElementById("quiz-container");if(qc)qc.contentEditable="false";
 var h1=document.querySelector("header h1");if(h1)h1.contentEditable="true";
 loadFonts(true);buildBar();fitBar();lift();
 window.addEventListener("resize",function(){fitBar();lift();});
 if(window.visualViewport){window.visualViewport.addEventListener("resize",lift);window.visualViewport.addEventListener("scroll",lift);}
 document.addEventListener("selectionchange",onSelChange);
 document.addEventListener("input",function(e){if(e.target.closest&&e.target.closest("#lum-bar,.lum-modal"))return;dirty=true;snapSoon();});
 document.addEventListener("click",function(e){
  if(!editing||e.target.closest("#lum-bar,.lum-modal"))return;
  var sec=e.target.closest("main .tab-content");
  if(!sec){select(null);return;}
  var qcEl=e.target.closest("#quiz-container");
  if(qcEl&&!e.shiftKey){select(qcEl);toast("Kotak kuis dipilih — warna/ukuran bisa diatur. Soal diedit/digandakan lewat ❓ Soal kuis");return;}
  if(e.shiftKey){
   var el=e.target;
   while(el&&el!==sec&&getComputedStyle(el).display==="inline")el=el.parentElement;
   select(el&&el!==sec&&!el.closest("#quiz-container")?el:null);
  }else select(findBlock(e.target,sec));
 });
 document.addEventListener("mouseup",function(){
 if(selected){
  var w=selected.style.width,pw=selected.parentElement?selected.parentElement.clientWidth:0;
  if(/px$/.test(w)&&pw>0)setW(selected,Math.min(100,Math.round(parseFloat(w)/pw*100)));
  if(/px$/.test(selected.style.height)&&!/^(TR|TD|TH|THEAD|TBODY|TABLE)$/.test(selected.tagName)){selected.style.minHeight=selected.style.height;selected.style.height="";}
  sync();snapSoon();
 }
});
 document.addEventListener("click",function(e){if(editing&&!e.target.closest("#lum-bar,.lum-modal")){setCell(cellOf(e.target));setChip(chipOf(e.target));}});
 document.addEventListener("keydown",function(e){
  if(!editing||!(e.ctrlKey||e.metaKey)||e.target.closest(".lum-modal"))return;
  var k=e.key.toLowerCase();
  if(k==="z"&&!e.shiftKey){e.preventDefault();step(-1);}
  else if(k==="y"||(k==="z"&&e.shiftKey)){e.preventDefault();step(1);}
  else if(k==="s"){e.preventDefault();saveAll();}
 });
 window.addEventListener("beforeunload",function(e){if(dirty){e.preventDefault();e.returnValue="";}});
 snap();dirty=false;updUndo();
 setInterval(wBadges,700);wBadges();
 toast("Mode edit aktif · editor v12.1");
}
/* ---------- catat aktivitas belajar siswa (untuk pembekuan otomatis di server) ----------
   Dihitung: membaca materi aktif ≥ 3 menit di halaman ini, atau menjawab soal kuis (walau satu).
   Hanya membuka halaman tidak dihitung. Tidak ditampilkan ke siswa. */
var lastPing=0;
function pingStudy(){
 var s=L.getSession();
 if(editing||!s||s.role!=="student"||s.type==="dummy"||Date.now()-lastPing<300000)return;
 lastPing=Date.now();L.api("touch").catch(function(){});
}
(function(){
 var acc=0,last=Date.now(),act=Date.now(),done=false;
 ["scroll","click","keydown","touchstart","touchmove","mousemove"].forEach(function(ev){window.addEventListener(ev,function(){act=Date.now();},{passive:true,capture:true});});
 setInterval(function(){
  var now=Date.now(),dt=now-last;last=now;
  if(done||editing||document.visibilityState!=="visible"||now-act>60000)return; /* tab tersembunyi / diam >1 menit tidak dihitung */
  acc+=Math.min(dt,5000);
  if(acc>=180000){done=true;pingStudy();}
 },2000);
 if(typeof window.handleSelectOption==="function"&&!window.__lumQ){
  var orig=window.handleSelectOption;window.__lumQ=1;
  window.handleSelectOption=function(){try{pingStudy();}catch(e){}return orig.apply(this,arguments);};
 }
})();
function setup(){
 function go(admin){
  if(admin){
   if(wantEdit)enterEdit();
   else{var f=document.createElement("button");f.className="lum-fab";f.textContent="✏️ Edit halaman";f.onclick=enterEdit;document.body.appendChild(f);}
  }else if(wantEdit)showLogin();
 }
 if(!L.getSession()){go(false);return;}
 L.refreshSession().then(function(me){go(!!me&&me.role==="admin");}).catch(function(){L.setSession(null);go(false);});
}

L.load().then(function(d){
 cms=d;applySaved();reveal();setup();
}).catch(function(){reveal();});
})();
