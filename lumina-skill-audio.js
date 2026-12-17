/* Lumina – audio halaman skill Listening (drop-in, v2).
   Pasang paling akhir sebelum </body>:
     <script src="lumina-skill-audio.js" data-plays="0"></script>
   - Suara Narrator / Woman / Man mengikuti pengaturan Exam Manager (sama dengan Pre-Test).
   - data-plays = batas putar per tombol di tab Latihan (0 = bebas, maks 10).
     Admin, tutor, dan akun Plus selalu bebas. Audio di tab Contoh/Jebakan tidak dibatasi.
   Cara kerja: skrip tidak mengganti fungsi halaman; ia hanya mengatur suara tiap ucapan
   sesaat sebelum diputar, dan menjaga hitungan putar pada tombol. */
(function(){
 if(window.__luminaSkillAudio)return;window.__luminaSkillAudio=true;
 var tag=document.currentScript;
 var LIM=Math.max(0,Math.min(10,Math.round(Number(tag&&tag.getAttribute("data-plays")))||0));
 var base=tag&&tag.src?tag.src.replace(/[^\/]*$/,""):"";
 var X=null,cfg=null,counts={},plan=null;
 function norm(t){return String(t||"").replace(/<[^>]*>/g,"").replace(/\s+/g," ").trim().toLowerCase();}
 function g(name){try{return (0,eval)("typeof "+name+"!=='undefined'?"+name+":null");}catch(e){return null;}}
 /* ---- peta teks -> peran, dibaca dari data halaman ---- */
 function collect(){
  var list=[];
  function add(a){if(!a)return;(Array.isArray(a)?a:[a]).forEach(function(s){if(s&&s.text)list.push([norm(s.text),s.role||"narrator"]);});}
  var ex=g("EXAMPLE_AUDIO_SEGMENTS");if(ex)Object.keys(ex).forEach(function(k){add(ex[k]);});
  var gr=g("AUDIO_GROUPS")||g("G");if(gr)Object.keys(gr).forEach(function(k){add(gr[k]&&(gr[k].segments||gr[k].segs));});
  var qs=g("quizQuestions")||g("Q");
  if(Array.isArray(qs))qs.forEach(function(q){add(q.ttsSegments);add(q.segs);if(q.narratorQuestion)list.push([norm(q.narratorQuestion),"narrator"]);});
  return list;
 }
 var index=null;
 function roleFor(u){
  if(!index)index=collect();
  var t=norm(u.text);
  if(/^(question|questions for|soal nomor)\b/.test(t))return "narrator";
  for(var i=0;i<index.length;i++)if(index[i][0]===t)return index[i][1];
  if(t.length>=6)for(var j=0;j<index.length;j++)if(index[j][0].indexOf(t)>=0)return index[j][1];
  var p=Number(u.pitch)||1;return p>1.05?"woman":p<0.95?"man":"narrator";
 }
 function unl(){
  if(!LIM)return true;
  try{var s=(window.Lumina&&Lumina.getSession&&Lumina.getSession())||JSON.parse(sessionStorage.getItem("luminaSession")||"null")||{};
   return s.role==="admin"||s.type==="tutor"||s.type==="plus";}catch(e){return false;}
 }
 /* ---- atur suara tiap ucapan ---- */
 function fix(u){
  try{
   if(!X||!X.planVoices||!u||u.__lum)return;u.__lum=1;
   if(/^id/i.test(u.lang||""))return;
   var role=roleFor(u);
   if(!plan)plan=X.planVoices(cfg||X.DEF_VOICES);
   var c=(cfg&&cfg[role])||(X.DEF_VOICES&&X.DEF_VOICES[role])||{},v=plan[role];
   if(v){u.voice=v;u.lang=v.lang||"en-US";}else u.lang="en-US";
   u.rate=c.rate||0.95;u.pitch=X.pitchFor(role,plan,c);
  }catch(e){}
 }
 function hook(){
  var ss=window.speechSynthesis;if(!ss||ss.__lumHooked)return;
  var orig=ss.speak;if(typeof orig!=="function")return;
  ss.speak=function(u){fix(u);return orig.call(ss,u);};ss.__lumHooked=true;
 }
 /* ---- batas putar pada tombol ---- */
 var RE=/\b(playQuestionAudio|playGroupAudio|playExampleAudio|playQ|playG|speak)\(/;
 function info(btn){
  if(!btn||btn.tagName!=="BUTTON")return null;
  var oc=btn.getAttribute("onclick")||"";if(!RE.test(oc))return null;
  if(/^btn-(trap|ex)\w*-audio$/.test(btn.id||""))return null;
  if(btn.closest("#content-examples,#content-pitfalls,#content-overview"))return null;
  return {key:oc.replace(/\s+/g,""),playing:/stop|⏸/i.test(btn.textContent||"")};
 }
 function left(key){return Math.max(0,LIM-(counts[key]||0));}
 document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("button"):null;if(!b)return;
  var oc=b.getAttribute("onclick")||"";
  if(/\b(resetQuiz|resetAll)\(/.test(oc)){counts={};setTimeout(refresh,30);return;}
  if(unl())return;
  var i=info(b);if(!i||i.playing)return;
  if(left(i.key)===0){e.stopImmediatePropagation();e.preventDefault();return;}
  counts[i.key]=(counts[i.key]||0)+1;setTimeout(refresh,30);
 },true);
 var css=document.createElement("style");
 css.textContent='button[data-lum-left]::after{content:" (" attr(data-lum-left) " left)";font-weight:500;opacity:.85;margin-left:3px}'+
  'button[data-lum-left="0"]:not([data-lum-on]){opacity:.5;cursor:not-allowed}';
 document.head.appendChild(css);
 var busy=false;
 function refresh(){
  if(busy)return;busy=true;
  try{
   var lim=!unl();
   document.querySelectorAll("button").forEach(function(b){
    var i=lim?info(b):null;
    if(!i){if(b.hasAttribute("data-lum-left")){b.removeAttribute("data-lum-left");b.removeAttribute("data-lum-on");}return;}
    var l=String(left(i.key));if(b.getAttribute("data-lum-left")!==l)b.setAttribute("data-lum-left",l);
    if(i.playing)b.setAttribute("data-lum-on","1");else b.removeAttribute("data-lum-on");
   });
  }finally{busy=false;}
 }
 var t=null;
 new MutationObserver(function(){clearTimeout(t);t=setTimeout(refresh,40);}).observe(document.body,{childList:true,subtree:true,characterData:true});
 function load(cb){
  if(window.LuminaExam){X=window.LuminaExam;return cb();}
  var s=document.createElement("script");s.src=base+"lumina-exam.js?v=20261218";
  s.onload=function(){X=window.LuminaExam;cb();};s.onerror=function(){cb();};document.head.appendChild(s);
 }
 hook();
 load(function(){
  hook();
  if(X&&X.fetchPublished)X.fetchPublished().then(function(p){if(p&&p.settings&&p.settings.voices){cfg=p.settings.voices;plan=null;}});
  refresh();
 });
 /* suara sistem kadang baru tersedia belakangan: rencanakan ulang */
 if(window.speechSynthesis&&"onvoiceschanged" in window.speechSynthesis){
  var prev=window.speechSynthesis.onvoiceschanged;
  window.speechSynthesis.onvoiceschanged=function(){plan=null;if(prev)prev.apply(this,arguments);};
 }
})();
