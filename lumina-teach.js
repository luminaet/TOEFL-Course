/* LUMINA PROJECT 2026 — Mode Tutor (mengajar).
   Tutor/admin menyalakan mode dari papan. Selama aktif: timer berhenti, soal Pre-Test tampil urut asli (tanpa acak),
   dan hal yang sama berlaku untuk mahasiswa di kelas tutor itu (mereka memeriksa status tiap beberapa detik).
   Papan ditutup -> mode mati, semuanya kembali seperti semula. */
(function(){
"use strict";
var on=false,mine=false,fol=false,pos='',subs=[],hb=null,poll=null,ban=null;
function sess(){try{return window.Lumina&&Lumina.getSession&&Lumina.getSession()||null;}catch(e){return null;}}
function isTutor(){var s=sess();return !!s&&(s.type==="tutor"||s.role==="admin");}
function isStudent(){var s=sess();return !!s&&s.role==="student"&&s.type!=="dummy"&&s.type!=="tutor";}
function api(a,p){return (window.Lumina&&Lumina.api)?Lumina.api(a,p):Promise.reject(new Error("no api"));}
function banner(){
  if(!ban){
    var st=document.createElement("style");
    st.textContent=".lt-ban{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9600;background:#14532d;color:#fff;font:700 12px system-ui,sans-serif;padding:6px 14px;border-radius:999px;box-shadow:0 3px 12px rgba(0,0,0,.3);display:none;pointer-events:none;max-width:92vw;text-align:center}.lt-ban.on{display:block}";
    document.head.appendChild(st);
    ban=document.createElement("div");ban.className="lt-ban";ban.setAttribute("translate","no");
    document.body.appendChild(ban);}
}
var bt=null;
function toast(msg){banner();ban.textContent=msg;ban.classList.add("on");clearTimeout(bt);bt=setTimeout(function(){ban.classList.remove("on");},2000);}
function set(v){
  v=!!v;if(v===on)return;on=v;banner();if(!on&&ban)ban.classList.remove("on");if(on&&mine)toast("● Mode tutor aktif");
  subs.slice().forEach(function(f){try{f(on);}catch(e){}});
}
/* ---- sisi tutor ---- */
function beat(){if(mine)api("teachSet",{on:true,follow:fol,pos:pos}).catch(function(){});}
function start(){
  if(!isTutor()||mine)return;
  mine=true;set(true);beat();clearInterval(hb);hb=setInterval(beat,15000);
  api("teachSet",{on:true,follow:fol,pos:pos}).catch(function(){mine=false;clearInterval(hb);set(false);try{alert("Mode Tutor gagal diaktifkan. Coba lagi.");}catch(e){}});
}
function stop(){
  if(!mine)return;
  mine=false;fol=false;clearInterval(hb);hb=null;set(false);
  api("teachSet",{on:false}).catch(function(){});
}
/* ---- sisi mahasiswa ---- */
function ctx(){
  var p=document.querySelector(".page:not(.hidden)");if(!p)return !document.querySelector(".page");
  var id=p.id||"";return id==="exam"||id==="run"||id==="materials"||id.indexOf("mat-")===0;
}
function check(){
  if(mine||!isStudent()||document.hidden||!ctx()){if(!mine&&on&&!ctx())set(false);return;}
  api("teachGet",{}).then(function(r){if(mine)return;var f=!!(r&&r.on&&r.follow),p=f?String(r.pos||''):'';if(f!==fol||p!==pos){fol=f;pos=p;}set(!!(r&&r.on));subs.slice().forEach(function(g){try{g(on);}catch(e){}});}).catch(function(){});
}
function init(){
  (function loop(){check();poll=setTimeout(loop,fol?3000:6000);})();
  document.addEventListener("visibilitychange",function(){if(!document.hidden)check();});
  window.addEventListener("pagehide",function(){if(mine){try{api("teachSet",{on:false});}catch(e){}}});
}
window.LuminaTeach={
  on:function(){return on;},
  mine:function(){return mine;},
  canHost:isTutor,
  start:start,stop:stop,
  toggle:function(){if(mine)stop();else start();},
  follow:function(){return on&&fol;},
  pos:function(v){if(v===undefined)return pos;v=String(v||"");if(mine&&v!==pos){pos=v;if(fol)beat();}return pos;},
  setFollow:function(v){fol=!!v;if(mine){beat();if(fol)toast("Kiosk: layar mahasiswa ikut pindah ke soal Anda dan tombol pindah soal mereka dikunci.");}},
  onChange:function(f){subs.push(f);}
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
