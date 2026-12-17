/* Lumina – audio halaman skill Listening (drop-in).
   Pasang SETELAH skrip halaman, sebelum </body>:
     <script src="lumina-skill-audio.js" data-plays="0"></script>
   data-plays = batas putar per soal (0 = bebas). Admin, tutor, dan Plus selalu bebas.
   Suara Narrator/Woman/Man mengikuti pengaturan Exam Manager (sama dengan Pre-Test). */
(function(){
 var tag=document.currentScript;
 var LIM=Math.max(0,Math.min(10,Math.round(Number(tag&&tag.getAttribute("data-plays")))||0));
 var base=tag&&tag.src?tag.src.replace(/[^\/]*$/,""):"";
 var X=null,voices=null,handle=null,plays={};
 var origPlay=window.playQuestionAudio,origStop=window.stopAudio,origUpd=window.updateAudioButtons,origRender=window.renderQuiz;
 if(typeof origPlay!=="function")return;
 function unl(){
  if(!LIM)return true;
  try{var s=(window.Lumina&&Lumina.getSession&&Lumina.getSession())||JSON.parse(sessionStorage.getItem("luminaSession")||"null")||{};
   return s.role==="admin"||s.type==="tutor"||s.type==="plus";}catch(e){return false;}
 }
 function left(id){return unl()?Infinity:Math.max(0,LIM-(plays[id]||0));}
 function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
 function toScript(q){
  var seg=q.ttsSegments&&q.ttsSegments.length?q.ttsSegments:[{role:"narrator",text:q.ttsText||q.question}];
  return seg.map(function(g){return cap(g.role||"narrator")+": "+String(g.text).replace(/\s+/g," ").trim();}).join("\n");
 }
 function stopMine(){if(handle){try{handle.stop();}catch(e){}handle=null;}}
 function load(cb){
  if(window.LuminaExam){X=window.LuminaExam;return cb();}
  var s=document.createElement("script");s.src=base+"lumina-exam.js?v=20261207";
  s.onload=function(){X=window.LuminaExam;cb();};s.onerror=function(){cb();};document.head.appendChild(s);
 }
 function badges(){
  if(unl())return;
  document.querySelectorAll("[data-audio-btn]").forEach(function(b){
   var id=Number(b.getAttribute("data-audio-btn")),l=left(id);
   var sp=document.createElement("span");sp.style.cssText="font-weight:500;opacity:.85;margin-left:4px";
   sp.textContent="("+l+" left)";b.appendChild(sp);
   if(l===0&&playingQuestionId!==id){b.disabled=true;b.style.opacity=".5";b.style.cursor="not-allowed";}
  });
 }
 window.updateAudioButtons=function(){origUpd();badges();};
 if(typeof origRender==="function")window.renderQuiz=function(){origRender();window.updateAudioButtons();};
 window.stopAudio=function(){stopMine();origStop();};
 window.playQuestionAudio=function(qId){
  var q=quizQuestions.find(function(i){return i.id===qId;});if(!q)return;
  if(playingQuestionId===qId){window.stopAudio();return;}
  if(!X||!X.speakScript)return origPlay(qId);
  if(left(qId)===0)return;
  hideTtsNotice();
  stopMine();if("speechSynthesis" in window)speechSynthesis.cancel();
  playingQuestionId=qId;plays[qId]=(plays[qId]||0)+1;window.updateAudioButtons();
  handle=X.speakScript(toScript(q),voices||X.DEF_VOICES,function(){
   if(playingQuestionId===qId){playingQuestionId=null;handle=null;window.updateAudioButtons();}
  });
 };
 if(typeof window.resetQuiz==="function"){var r=window.resetQuiz;window.resetQuiz=function(){plays={};r();};}
 load(function(){
  if(X&&X.fetchPublished)X.fetchPublished().then(function(p){if(p&&p.settings)voices=p.settings.voices;});
  window.updateAudioButtons();
 });
})();
