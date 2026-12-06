/* lumina-quiz.js — mahasiswa mengerjakan latihan buatan tutor di index.html (?soal=KODE).
   Kunci & penjelasan tidak pernah dikirim ke browser; penilaian dilakukan di server. */
(function () {
"use strict";
const L = window.Lumina, esc = L.esc, KEY = "luminaSoal";
let ov = null, st = null;

/* tangkap ?soal=KODE agar tetap terbawa walau mahasiswa harus login dulu */
try {
 const m = (location.search || "").match(/[?&]soal=([A-Za-z0-9]{6,12})/);
 if (m) {
  sessionStorage.setItem(KEY, m[1].toLowerCase());
  const u = new URL(location.href); u.searchParams.delete("soal");
  history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
 }
} catch (e) {}

const fmt = s => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
function stopAudio() {
 if ("speechSynthesis" in window) speechSynthesis.cancel();
 if (ov) ov.querySelectorAll("audio").forEach(a => a.pause());
}
function cleanup() {
 if (st) clearInterval(st.timer);
 stopAudio();
 if (ov) { ov.remove(); ov = null; }
 st = null;
}
function mount(html) {
 if (!ov) {
  ov = document.createElement("div"); ov.id = "qz-ov";
  ov.style.cssText = "position:fixed;inset:0;z-index:3500;background:var(--bg);overflow:auto;padding:20px";
  document.body.appendChild(ov);
 }
 ov.innerHTML = '<div style="max-width:820px;margin:0 auto">' + html + "</div>";
 ov.scrollTop = 0;
}

function intro(z) {
 if (st) clearInterval(st.timer);
 stopAudio();
 st = { z, done: false, busy: false, tried: false, remaining: z.minutes * 60, t0: 0, timer: null };
 mount(`<div class="panel"><div class="kicker">LATIHAN DARI TUTOR</div><h2 style="margin:0 0 6px">${esc(z.title)}</h2>
  <p class="sk-meta" style="font-size:12.5px;margin:0 0 14px">Tutor: <b>${esc(z.tutorName)}</b> · ${z.questions.length} soal · ${z.minutes} menit</p>
  <div class="notice">Waktu mulai berjalan setelah Anda menekan <b>Mulai</b>. Jawaban dinilai otomatis saat dikirim atau saat waktu habis. Kunci dan pembahasan akan dibagikan oleh tutor Anda.</div>
  <div class="row"><button class="btn" id="qz-go">Mulai mengerjakan →</button><button class="btn secondary" id="qz-x">Batal</button></div></div>`);
 ov.querySelector("#qz-go").onclick = () => start();
 ov.querySelector("#qz-x").onclick = cleanup;
}

function start() {
 const z = st.z; let extra = "";
 if (z.passage) extra += `<div class="material" style="margin-bottom:16px"><h3>Reading passage</h3><div class="cm-body" style="margin-top:0;white-space:pre-wrap">${esc(z.passage)}</div></div>`;
 if (z.kind === "listening") {
  const url = L.safeUrl(z.audioUrl);
  if (url) extra += `<div class="audio-box"><b style="font-size:13px">Audio</b><p>Anda boleh memutar ulang audio sebelum mengirim.</p><audio controls preload="none" src="${esc(url)}"></audio></div>`;
  else if (z.audioScript) extra += `<div class="audio-box"><b style="font-size:13px">Audio</b><p>Tekan putar untuk mendengarkan. Boleh diulang.</p><div class="row" style="margin-top:8px"><button class="btn small" id="qz-tts">▶ Putar percakapan</button><button class="btn secondary small" id="qz-tts-x">■ Stop</button></div></div>`;
 }
 const qs = z.questions.map((q, i) => `<article class="question"><div class="q-meta">Soal ${i + 1} dari ${z.questions.length}${q.topic ? " · " + esc(q.topic) : ""}</div>
  ${q.ctx ? `<div class="q-ctx">${esc(q.ctx)}</div>` : ""}<div class="q-text">${esc(q.q)}</div>
  <div class="options">${q.o.map((o, j) => `<label class="option"><input type="radio" name="zq-${i}" value="${j}"><span>${"ABCD"[j]}. ${esc(o)}</span></label>`).join("")}</div></article>`).join("");
 mount(`<div class="panel"><div class="page-title"><div><div class="kicker">LATIHAN DARI TUTOR</div><h2>${esc(z.title)}</h2><p>Pilih jawaban terbaik untuk setiap soal.</p></div><span class="timer" id="qz-t">${fmt(st.remaining)}</span></div>
  ${extra}${qs}<div class="row" id="qz-act"><button class="btn" id="qz-send">Kirim jawaban</button><button class="btn secondary" id="qz-leave">Keluar</button></div><div id="qz-res" class="result"></div></div>`);
 const tts = ov.querySelector("#qz-tts");
 if (tts) {
  tts.onclick = () => {
   if (!("speechSynthesis" in window)) { alert("Browser ini tidak mendukung suara."); return; }
   stopAudio(); const u = new SpeechSynthesisUtterance(z.audioScript); u.lang = "en-US"; u.rate = .88; speechSynthesis.speak(u);
  };
  ov.querySelector("#qz-tts-x").onclick = stopAudio;
 }
 ov.querySelector("#qz-send").onclick = () => { if (confirm("Kirim jawaban sekarang?")) submit(false); };
 ov.querySelector("#qz-leave").onclick = () => { if (confirm("Keluar? Jawaban Anda tidak akan tersimpan.")) cleanup(); };
 st.t0 = Date.now();
 st.timer = setInterval(() => {
  if (!st || st.done) return;
  const tm = ov && ov.querySelector("#qz-t");
  if (st.remaining > 0) { st.remaining--; if (tm) tm.textContent = fmt(st.remaining); }
  else { if (tm) tm.textContent = "Waktu habis"; if (!st.tried && !st.busy) { st.tried = true; submit(true); } }
 }, 1000);
}

function submit(auto) {
 if (!st || st.done || st.busy) return;
 st.busy = true;
 const z = st.z;
 const answers = z.questions.map((_, i) => { const c = ov.querySelector('input[name="zq-' + i + '"]:checked'); return c ? Number(c.value) : null; });
 const sec = Math.round((Date.now() - st.t0) / 1000);
 L.api("quizSubmit", { code: z.code, answers, sec }).then(j => {
  st.done = true; clearInterval(st.timer); stopAudio();
  ov.querySelectorAll("input").forEach(x => x.disabled = true);
  const act = ov.querySelector("#qz-act"); if (act) act.classList.add("hidden");
  const r = ov.querySelector("#qz-res"); r.classList.add("show");
  r.innerHTML = `<div class="kicker">${auto ? "WAKTU HABIS · " : ""}HASIL</div><div class="result-score">${j.score}/${j.total}</div><b>${j.pct}% benar</b>
   <p>${j.saved ? "Hasil Anda sudah terkirim ke tutor. Kunci jawaban dan pembahasan akan dibagikan oleh tutor Anda." : "Pratinjau tutor/admin: hasil ini tidak disimpan."}</p>
   <div class="row" style="justify-content:center"><button class="btn small" id="qz-again">Kerjakan lagi</button><button class="btn secondary small" id="qz-close">Tutup</button></div>`;
  r.querySelector("#qz-again").onclick = () => intro(z);
  r.querySelector("#qz-close").onclick = cleanup;
  r.scrollIntoView({ behavior: "smooth", block: "center" });
 }).catch(e => { st.busy = false; alert(e.message || "Gagal mengirim jawaban. Coba lagi."); });
}

function openQuiz(code) {
 L.api("quizGet", { code }).then(j => { cleanup(); intro(j.quiz); }).catch(e => alert(e.message || "Latihan tidak dapat dibuka."));
}
function maybeOpen() {
 const code = sessionStorage.getItem(KEY);
 if (!code || !L.getSession() || ov) return;
 sessionStorage.removeItem(KEY);
 if (typeof me !== "undefined" && me && me.type === "dummy") { alert("Akun demo tidak dapat mengerjakan latihan."); return; }
 openQuiz(code);
}
window.LuminaQuiz = { maybeOpen, open: openQuiz };
if (!document.body.classList.contains("loading")) setTimeout(maybeOpen, 0);
})();
