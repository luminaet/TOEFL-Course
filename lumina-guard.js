/* Lumina Guard — pencegah kecurangan ringan untuk halaman soal.
   Menyulitkan salin/cetak/klik kanan, memberi watermark nama, dan mencatat berapa kali mahasiswa
   meninggalkan halaman. TIDAK bisa mencegah screenshot atau foto layar; watermark membantu melacak kebocoran.
   Pakai: LuminaGuard.start({key,name,skip,maxLeave,onLimit}) / LuminaGuard.stop() / LuminaGuard.watch(["#run","#exam"]) */
(function(){
"use strict";
var WM_COLOR="rgba(90,98,115,.5)",WM_PT=10;   /* warna/transparansi dan ukuran huruf (pt) */
var st={on:false,n:0,key:"",name:"",max:0,onLimit:null,lock:0,wm:null,msg:null,msgT:0};
function $(i){return document.getElementById(i);}
function sess(){try{return window.Lumina&&Lumina.getSession&&Lumina.getSession();}catch(e){return null;}}
function css(){if($("lg-css"))return;var s=document.createElement("style");s.id="lg-css";
 s.textContent="body.lg-on{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}body.lg-on input,body.lg-on textarea{-webkit-user-select:text;user-select:text}"+
 "@media print{body.lg-on{display:none!important}}"+
 "#lg-wm{position:fixed;top:0;bottom:0;right:0;width:16px;overflow:hidden;pointer-events:none;z-index:2147483000}"+
 "#lg-wm span{display:block;writing-mode:vertical-rl;transform:rotate(180deg);font:700 "+WM_PT+"pt Arial,sans-serif;color:"+WM_COLOR+";white-space:pre;line-height:16px;user-select:none;text-transform:uppercase;width:16px}"+
 "#lg-msg{position:fixed;left:50%;top:10px;transform:translateX(-50%);max-width:92vw;background:#b3261e;color:#fff;font:700 12.5px/1.4 Arial,sans-serif;padding:9px 14px;border-radius:10px;z-index:2147483001;box-shadow:0 6px 22px #0004;pointer-events:none;text-align:center}";
 document.head.appendChild(s);}
function wm(){var el=st.wm;if(!el){el=st.wm=document.createElement("div");el.id="lg-wm";el.setAttribute("aria-hidden","true");document.body.appendChild(el);}
 /* satu baris vertikal penuh dari atas ke bawah: nama (huruf kapital) diulang sampai memenuhi tinggi layar */
 var u=String(st.name||"").toUpperCase().replace(/\s+/g," ").trim()+" ",sp=document.createElement("span");el.innerHTML="";el.appendChild(sp);
 var t=u,n=0,H=window.innerHeight+40;sp.textContent=t;
 while(sp.offsetHeight<H&&n++<400){t+=u;sp.textContent=t;}place();}
/* batasi watermark di antara header dan footer (tidak menimpa keduanya, ikut menyesuaikan saat scroll) */
function box(q){var e=document.querySelector(q);if(!e)return null;var r=e.getBoundingClientRect(),cs=getComputedStyle(e);return (r.height>0&&cs.display!=="none"&&cs.visibility!=="hidden")?r:null;}
function place(){var el=st.wm;if(!el)return;var h=box("header, .hero"),f=box("footer"),vh=window.innerHeight,top=h?Math.min(vh,Math.max(0,h.bottom)):0,bot=f?Math.min(vh,Math.max(0,vh-f.top)):0;el.style.top=Math.round(top)+"px";el.style.bottom=Math.round(bot)+"px";}
/* ---- anti terjemahan otomatis browser (Google Translate / Chrome / Edge / Safari / Firefox) ---- */
function noTr(){try{var h=document.head;if(h&&!h.querySelector('meta[name="google"][content="notranslate"]')){var m=document.createElement("meta");m.name="google";m.content="notranslate";h.appendChild(m);}
 var de=document.documentElement;de.setAttribute("translate","no");de.classList.add("notranslate");if(document.body){document.body.setAttribute("translate","no");document.body.classList.add("notranslate");}}catch(e){}}
noTr();
var TRSEL=".q-text,.q .t,.pass-body,label.opt,.options label",trOrig=typeof WeakMap!=="undefined"?new WeakMap():null,trT=0;
function normTxt(n){var c=n.cloneNode(true);[].forEach.call(c.querySelectorAll(".lb-add,.ln,button,audio,script"),function(x){x.parentNode.removeChild(x);});return (c.textContent||"").replace(/\s+/g," ").trim();}
function trCheck(){if(!st.on)return;var de=document.documentElement,hit=/translated-(ltr|rtl)/.test(de.className||"")||(document.body&&/translated-(ltr|rtl)/.test(document.body.className||""));
 if(!hit&&document.querySelector("#exam font,#run font,.question font,.q font,.pass-body font"))hit=true;
 if(!hit&&trOrig){var els=document.querySelectorAll(TRSEL);for(var i=0;i<els.length;i++){var e=els[i];if(e.closest&&e.closest("#lb-panel"))continue;var t=normTxt(e);if(!trOrig.has(e))trOrig.set(e,t);else if(trOrig.get(e)!==t){hit=true;break;}}}
 if(hit){var now=Date.now();if(!st.tr){st.tr=1;st.trAt=now;leave("tr");}else if(now-st.trAt>20000){st.trAt=now;toast("Terjemahan otomatis masih aktif. Matikan terjemahan browser agar soal tampil asli.");}}
 else st.tr=0;}
var pq=0;function placeSoon(){if(pq)return;pq=requestAnimationFrame(function(){pq=0;if(st.on)place();});}
function toast(t){if(!st.msg){st.msg=document.createElement("div");st.msg.id="lg-msg";document.body.appendChild(st.msg);}
 st.msg.textContent=t;st.msg.style.display="block";clearTimeout(st.msgT);st.msgT=setTimeout(function(){if(st.msg)st.msg.style.display="none";},4500);}
function save(){try{sessionStorage.setItem("lg:"+st.key,String(st.n));}catch(e){}}
function leave(why){if(!st.on)return;var t=Date.now();if(t-st.lock<900)return;st.lock=t;st.n++;save();
 if(why==="ss")toast("Tangkapan layar terdeteksi. Aktivitas ini dicatat dan dapat dilihat tutor.");
 else if(why==="tr")toast("Terjemahan otomatis browser terdeteksi. Matikan terjemahan agar soal tampil asli. Aktivitas ini dicatat dan dapat dilihat tutor.");
 else toast("Anda meninggalkan halaman soal ("+st.n+"×). Aktivitas ini dicatat dan dapat dilihat tutor.");
 if(st.max&&st.n>=st.max&&st.onLimit){var f=st.onLimit;st.onLimit=null;try{f(st.n);}catch(e){}}}
function inField(e){var t=e.target;return t&&(t.tagName==="INPUT"&&/^(text|search|email|password|tel|url|number)$/i.test(t.type||"text")||t.tagName==="TEXTAREA"||(t.closest&&!!t.closest(".lb-ed")));}
function stop_(e){e.preventDefault();e.stopPropagation();return false;}
function onKey(e){if(!st.on)return;var k=String(e.key||"").toLowerCase(),c=e.ctrlKey||e.metaKey;
 if(k==="printscreen"||(e.metaKey&&e.shiftKey&&/^[345]$/.test(k))){try{navigator.clipboard&&navigator.clipboard.writeText(" ");}catch(x){}leave("ss");return;}
 if(e.type!=="keydown")return;
 if(k==="f12"||(c&&e.shiftKey&&/^[ijc]$/.test(k))){return stop_(e);}
 if(c&&/^[cxapsu]$/.test(k)&&!inField(e))return stop_(e);}
function onBlock(e){if(!st.on)return;if(e.type==="selectstart"&&inField(e))return;return stop_(e);}
var bound=false;
function bind(){if(bound)return;bound=true;
 ["copy","cut","contextmenu","dragstart","selectstart"].forEach(function(t){document.addEventListener(t,onBlock,true);});
 document.addEventListener("keydown",onKey,true);document.addEventListener("keyup",onKey,true);
 document.addEventListener("visibilitychange",function(){if(document.hidden)leave("tab");});
 window.addEventListener("blur",function(){setTimeout(function(){if(st.on&&!document.hasFocus()&&!(document.activeElement&&document.activeElement.tagName==="IFRAME"))leave("tab");},50);});
 window.addEventListener("beforeprint",function(){leave("tab");});
 try{new MutationObserver(function(){trCheck();}).observe(document.documentElement,{attributes:true,attributeFilter:["class","lang","translate"]});}catch(e){}
 setInterval(trCheck,1500);
 window.addEventListener("resize",function(){if(st.on)wm();});window.addEventListener("scroll",placeSoon,{passive:true,capture:true});}
var why="belum dipanggil";
function start(o){o=o||{};if(st.on)return;var s=sess();
 var dbg=/[?&#](lgdebug|guard=1)/.test(location.href);
 if(o.skip&&!dbg){why="dilewati (pratinjau)";return;}
 if(s&&(s.role==="admin"||s.type==="tutor")&&!dbg){why="akun admin/tutor dikecualikan (tambahkan ?lgdebug di alamat untuk mencoba)";return;}
 why="aktif";
 css();bind();st.key=o.key||"x";st.name=String(o.name||(s&&s.name)||(s&&s.user)||"");st.max=Number(o.maxLeave)||0;st.onLimit=o.onLimit||null;
 try{st.n=Number(sessionStorage.getItem("lg:"+st.key))||0;}catch(e){st.n=0;}
 noTr();st.tr=0;st.on=true;st.lock=Date.now();document.body.classList.add("lg-on");wm();if(dbg)toast("Guard AKTIF — nama watermark: "+(st.name||"(kosong)"));}
function stop(){st.on=false;document.body.classList.remove("lg-on");if(st.wm){st.wm.remove();st.wm=null;}if(st.msg)st.msg.style.display="none";}
function reset(){st.n=0;save();}
/* Pantau bagian halaman: aktif selama salah satu elemen terlihat (dipakai di index.html: #run, #exam) */
function watch(sels,o){o=o||{};var els=sels.map(function(q){return document.querySelector(q);}).filter(Boolean);
 function vis(){return els.some(function(e){return !e.classList.contains("hidden")&&e.offsetParent!==null;});}
 function sync(){var v=vis();if(v&&!st.on){var s=sess();start({key:(o.key||"page")+":"+(s&&s.user||""),name:s&&s.name});}else if(!v&&st.on)stop();}
 var mo=new MutationObserver(sync);els.forEach(function(e){mo.observe(e,{attributes:true,attributeFilter:["class","style"]});});sync();}
/* kirim jumlah pindah tab ke server bersama pengiriman jawaban */
function hook(){var L=window.Lumina;if(!L||!L.api||L.api.__lg)return;var o=L.api;
 L.api=function(a,p){if((a==="gradeExam"||a==="exSubmit")&&p&&typeof p==="object")p.leaves=st.n;return o.apply(this,arguments);};L.api.__lg=1;}
hook();window.addEventListener("load",hook);
window.LuminaGuard={start:start,stop:stop,watch:watch,leaves:function(){return st.n;},reset:reset,active:function(){return st.on;},why:function(){return why;}};
/* otomatis: kalau halaman punya #run / #exam (index.html), cukup memuat file ini */
var auto=false;function autoWatch(){if(auto)return;if(document.getElementById("run")||document.getElementById("exam")){auto=true;watch(["#run","#exam"]);}}
if(document.readyState==="complete")setTimeout(autoWatch,0);else window.addEventListener("load",function(){setTimeout(autoWatch,0);});
})();
