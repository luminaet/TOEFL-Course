/* tutor-soal.js — fitur "Buat Soal" Panel Tutor.
   Dimuat SETELAH script utama di tutor.html (memakai L, $, A, TABS, title, modal, toast, qrCanvas, fmtDate milik tutor.html). */
(function () {
"use strict";

const KIND = {
 listening: { name: "Listening", ico: "🎧",
  tip: "Isi <b>link audio</b> (mp3 / Google Drive) <u>atau</u> <b>teks percakapan</b> untuk suara browser. Satu audio dipakai untuk semua soal dalam satu latihan, jadi buat latihan terpisah untuk audio yang berbeda. Contoh pertanyaan: <i>What does the man mean?</i>, <i>What will the woman probably do next?</i>" },
 swo: { name: "Structure & Written Expression", ico: "✍️",
  tip: "<b>Structure:</b> tulis kalimat dengan <code>_____</code> sebagai bagian kosong, pilihan A–D berisi kemungkinan isian. <b>Written Expression:</b> tulis kalimat utuh, lalu pilihan A–D berisi bagian yang digarisbawahi; mahasiswa memilih bagian yang salah. Isi <b>Topik</b> (mis. Subject-Verb Agreement) agar mudah dianalisis." },
 reading: { name: "Reading", ico: "📖",
  tip: "Tempel <b>teks bacaan (passage)</b> pada kolom di bawah. Semua soal merujuk ke bacaan itu, jadi tulis pertanyaan yang jawabannya ada di teks (main idea, detail, inference, vocabulary in context). Buat latihan terpisah untuk bacaan yang berbeda." }
};
const QA = {};
let QZ = null, qzErr = "", qzBusy = false, mode = "list", cur = null, qEdit = null, qImp = false, RES = [], resQz = null;

const fmtDT = ts => ts ? new Date(ts).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const quizUrl = c => new URL("index.html?soal=" + encodeURIComponent(c), location.href).href;
const kd = k => KIND[k] || KIND.swo;
const clone = o => JSON.parse(JSON.stringify(o));

if (!TABS.some(t => t[0] === "quiz")) TABS.splice(2, 0, ["quiz", "📝", "Buat Soal"]);

function loadQz() {
 qzBusy = true;
 return L.api("quizList").then(j => { QZ = j.quizzes || []; qzErr = ""; })
  .catch(e => { qzErr = e.message || "Gagal memuat."; QZ = QZ || []; })
  .then(() => { qzBusy = false; });
}
window.vQuiz = function () { if (mode === "edit") return vEdit(); if (mode === "res") return vRes(); return vList(); };

/* ---------- parser impor teks (sama dengan Content Manager admin) ---------- */
function parseQuestions(text) {
 const blocks = String(text).replace(/\r/g, "").split(/\n\s*\n+/).map(b => b.trim()).filter(Boolean), items = [], errs = [];
 blocks.forEach((b, bi) => {
  const it = { q: "", o: ["", "", "", ""], a: -1, e: "", topic: "", ctx: "" }; let c = null, m;
  b.split("\n").forEach(line => {
   if ((m = line.match(/^\s*(?:Q(?:uestion)?|Soal)\s*[:.)\-]\s*(.*)$/i))) { it.q = m[1]; c = "q"; }
   else if ((m = line.match(/^\s*([A-D])\s*[).:]\s*(.*)$/i))) { it.o["ABCD".indexOf(m[1].toUpperCase())] = m[2].trim(); c = null; }
   else if ((m = line.match(/^\s*(?:Answer|Jawaban|Ans)\s*[:=]\s*([A-D])/i))) { it.a = "ABCD".indexOf(m[1].toUpperCase()); c = null; }
   else if ((m = line.match(/^\s*(?:Explain(?:ation)?|Penjelasan|Exp)\s*[:=]\s*(.*)$/i))) { it.e = m[1]; c = "e"; }
   else if ((m = line.match(/^\s*(?:Topic|Topik)\s*[:=]\s*(.*)$/i))) { it.topic = m[1]; c = null; }
   else if ((m = line.match(/^\s*(?:Context|Konteks|Passage)\s*[:=]\s*(.*)$/i))) { it.ctx = m[1]; c = "ctx"; }
   else if (c) { it[c] += " " + line.trim(); }
  });
  ["q", "e", "topic", "ctx"].forEach(k => it[k] = it[k].trim());
  if (!it.q || it.o.some(x => !x) || it.a < 0) errs.push(bi + 1); else items.push(it);
 });
 return { items, errs };
}

/* ---------- DAFTAR ---------- */
function vList() {
 const head = title("BUAT SOAL", "Buat soal latihan harian", "Buat latihan pendek per bagian (Listening, Structure &amp; Written Expression, Reading), bagikan lewat tautan atau QR, lalu pantau hasilnya. Mahasiswa mengerjakan di platform tanpa melihat kunci; kunci dan penjelasan hanya ada di sini.");
 if (QZ === null) {
  $("#view").innerHTML = head + '<div class="note">Memuat…</div>';
  if (!qzBusy) loadQz().then(() => { if (tab === "quiz" && mode === "list") vList(); });
  return;
 }
 const mk = Object.keys(KIND).map(k => `<button class="btn small" data-act="qzNew" data-id="${k}">${KIND[k].ico} ${esc(KIND[k].name)}</button>`).join("");
 const cards = QZ.map(z => {
  const K = kd(z.kind), n = ((z.data || {}).questions || []).length;
  return `<div class="box cls-card ${z.open ? "" : "off"}">
   <div class="boxhead"><h3>${esc(z.title)} <span class="tag tutor">${K.ico} ${esc(K.name)}</span> <span class="tag ${z.open ? "ok" : "bad"}">${z.open ? "Dibuka" : "Ditutup"}</span></h3><span class="hint">${z.count} pengerjaan · ${z.students} mahasiswa</span></div>
   <p class="hint" style="margin:0 0 10px">${n} soal · ${z.minutes} menit · dibuat ${fmtDT(z.createdAt)}${z.updatedAt - z.createdAt > 60000 ? " · diubah " + fmtDT(z.updatedAt) : ""}</p>
   <div class="row"><button class="btn small" data-act="qzShare" data-id="${esc(z.code)}">🔗 Bagikan (tautan / QR)</button><button class="btn secondary small" data-act="qzRes" data-id="${esc(z.code)}">📊 Hasil &amp; kunci</button><button class="btn secondary small" data-act="qzEdit" data-id="${esc(z.code)}">Edit</button><button class="btn secondary small" data-act="qzToggle" data-id="${esc(z.code)}">${z.open ? "Tutup" : "Buka lagi"}</button><button class="btn danger small" data-act="qzDel" data-id="${esc(z.code)}">Hapus</button></div></div>`;
 }).join("");
 $("#view").innerHTML = head +
  (qzErr ? `<div class="note" style="background:#fff3f4;color:#8f2234">⚠️ ${esc(qzErr)} <button class="btn small" data-act="qzReload">Coba lagi</button></div>` : "") +
  `<div class="box"><h3>Buat latihan baru</h3><p class="sub">Pilih bagian TOEFL. Bentuk soal menyesuaikan pilihan Anda.</p><div class="row">${mk}</div></div>` +
  (cards || '<div class="note">Belum ada latihan. Buat yang pertama di atas.</div>');
}

/* ---------- EDITOR ---------- */
function sync() {
 if (!cur || !$("#qz-title")) return;
 cur.title = $("#qz-title").value; cur.minutes = Number($("#qz-min").value) || 10; cur.open = $("#qz-open").checked;
 if ($("#qz-audio")) { cur.data.audioUrl = L.normalizeAudioUrl($("#qz-audio").value.trim()); cur.data.audioScript = $("#qz-script").value.trim(); }
 if ($("#qz-pass")) cur.data.passage = $("#qz-pass").value;
}
function guide() {
 const K = kd(cur.kind);
 return `<div class="note"><b>Petunjuk membuat soal — ${esc(K.name)}</b><br>${K.tip}<br><br>
  Setiap soal wajib punya: <b>pertanyaan</b>, <b>4 pilihan (A–D)</b>, dan <b>satu kunci jawaban</b>. Opsional: teks pendukung, topik, dan penjelasan. Untuk Structure gunakan <code>_____</code> sebagai bagian kosong.
  <b>Kunci dan penjelasan tidak pernah ditampilkan ke mahasiswa</b>; keduanya hanya bisa Anda lihat di sini dan di halaman Hasil.</div>`;
}
function qForm(q) {
 return `<div class="box"><h3>${qEdit === "new" ? "Soal baru" : "Edit soal"}</h3><div class="form">
  <label>Teks pendukung <span class="hint">(opsional — mis. kutipan bacaan singkat yang tampil di atas soal)</span><textarea id="zq-ctx" rows="2">${esc(q.ctx || "")}</textarea></label>
  <label>Pertanyaan<textarea id="zq-q" rows="2" placeholder="${cur.kind === "swo" ? "Tulis soal. Untuk Structure gunakan _____ sebagai bagian kosong." : "Tulis pertanyaan."}">${esc(q.q)}</textarea></label>
  <div class="grid2">${[0, 1, 2, 3].map(i => `<label>Pilihan ${"ABCD"[i]}<input id="zq-o${i}" value="${esc(q.o[i] || "")}"></label>`).join("")}</div>
  <div class="grid2"><label>Jawaban benar (kunci)<select id="zq-a">${[0, 1, 2, 3].map(i => `<option value="${i}" ${i === q.a ? "selected" : ""}>${"ABCD"[i]}</option>`).join("")}</select></label><label>Topik (opsional)<input id="zq-topic" value="${esc(q.topic || "")}" placeholder="mis. Subject-Verb Agreement"></label></div>
  <label>Penjelasan jawaban (opsional, hanya tutor yang melihat)<textarea id="zq-e" rows="2">${esc(q.e || "")}</textarea></label>
  <div class="row"><button class="btn" data-act="qzQSave">Simpan soal</button><button class="btn secondary" data-act="qzQCancel">Batal</button></div></div></div>`;
}
function qBlock() {
 const list = cur.data.questions;
 if (qEdit !== null) {
  const q = qEdit === "new" ? { q: "", o: ["", "", "", ""], a: 0, e: "", topic: "", ctx: "" } : list[qEdit];
  if (!q) { qEdit = null; return qBlock(); }
  return qForm(q);
 }
 let h = `<div class="row" style="margin-bottom:10px"><button class="btn" data-act="qzQNew">＋ Soal baru</button><button class="btn secondary" data-act="qzImpToggle">${qImp ? "Tutup impor" : "⬆ Impor banyak soal (teks)"}</button></div>`;
 if (qImp) h += `<div class="box"><h3>Impor soal dari teks</h3><p class="sub">Pisahkan tiap soal dengan satu baris kosong. Format:</p>
  <pre style="background:#f7f8fb;border-radius:9px;padding:10px 12px;font-size:12px;line-height:1.6;overflow:auto;margin:0 0 10px">Q: The committee _____ the final decision yesterday.
A) make
B) makes
C) made
D) making
Answer: C
Explain: 'Yesterday' requires the simple past.
Topic: Verb tense
Context: (opsional) teks pendukung</pre>
  <div class="form"><textarea id="zq-imp" rows="9" placeholder="Tempel soal di sini…"></textarea><div class="row"><button class="btn" data-act="qzImpRun">Impor</button></div></div></div>`;
 h += `<div class="box"><h3>Daftar soal (${list.length})</h3>` + (list.length ? list.map((q, i) => `<div class="item"><div class="main"><div class="t">${i + 1}. ${esc(q.q)}${q.topic ? ` <span class="tag">${esc(q.topic)}</span>` : ""}</div><div class="opts">${q.o.map((o, j) => `<span class="${j === q.a ? "ok" : ""}">${"ABCD"[j]}. ${esc(o)}${j === q.a ? " ✓" : ""}</span>`).join("")}</div>${q.e ? `<div class="s"><b>Penjelasan:</b> ${esc(q.e)}</div>` : ""}</div>
   <div class="acts"><button class="btn secondary small" data-act="qzQUp" data-id="${i}" ${i === 0 ? "disabled" : ""}>↑</button><button class="btn secondary small" data-act="qzQDown" data-id="${i}" ${i === list.length - 1 ? "disabled" : ""}>↓</button><button class="btn secondary small" data-act="qzQEdit" data-id="${i}">Edit</button><button class="btn danger small" data-act="qzQDel" data-id="${i}">Hapus</button></div></div>`).join("") : '<div class="empty">Belum ada soal.</div>') + "</div>";
 return h;
}
function vEdit() {
 const z = cur, K = kd(z.kind), d = z.data;
 let h = title("BUAT SOAL", (z.code ? "Ubah" : "Buat") + " latihan — " + esc(K.name), "Susun soal untuk latihan harian mahasiswa, atur durasi, lalu simpan dan bagikan.") +
  `<div class="row" style="margin-bottom:12px"><button class="btn secondary small" data-act="qzBack">← Daftar latihan</button><button class="btn small" data-act="qzSave">💾 Simpan latihan</button></div>` + guide();
 if (qEdit === null) {
  h += `<div class="box"><h3>Pengaturan latihan</h3><div class="form">
   <label>Judul / nama latihan<input id="qz-title" maxlength="80" value="${esc(z.title)}" placeholder="mis. Latihan Harian 3 — Subject-Verb Agreement"></label>
   <div class="grid2"><label>Durasi mengerjakan (menit)<input id="qz-min" type="number" min="1" max="180" value="${z.minutes}"></label>
   <label style="display:flex;gap:8px;align-items:center;align-self:end"><input id="qz-open" type="checkbox" style="width:auto" ${z.open ? "checked" : ""}> Latihan dibuka (bisa dikerjakan)</label></div>`;
  if (z.kind === "listening") h += `<label>Link audio<input id="qz-audio" value="${esc(d.audioUrl || "")}" placeholder="https://…/audio.mp3 atau link Google Drive"><span class="hint">Google Drive: bagikan ke “Siapa saja yang memiliki link”, lalu tempel; otomatis diubah ke link unduhan.</span></label>
   <label>Teks untuk suara browser (opsional)<textarea id="qz-script" rows="4" placeholder="Woman: … Man: …">${esc(d.audioScript || "")}</textarea><span class="hint">Dipakai hanya jika link audio kosong.</span></label>`;
  if (z.kind === "reading") h += `<label>Teks bacaan (passage)<textarea id="qz-pass" rows="10" placeholder="Tempel teks bacaan di sini. Paragraf dipisah baris kosong.">${esc(d.passage || "")}</textarea></label>`;
  h += `</div></div>`;
 }
 $("#view").innerHTML = h + qBlock();
}

/* ---------- HASIL ---------- */
function vRes() {
 const z = resQz, qs = (z.data || {}).questions || [];
 const best = {}; RES.forEach(r => { if (!best[r.user] || r.pct > best[r.user].pct) best[r.user] = r; });
 const bs = Object.keys(best).map(u => best[u]);
 const avg = bs.length ? Math.round(bs.reduce((t, r) => t + r.pct, 0) / bs.length) : null, top = bs.length ? Math.max.apply(null, bs.map(r => r.pct)) : null;
 const rows = RES.map(r => `<tr><td>${esc(r.name || r.user)}<div class="hint">${esc(r.user)}</div></td><td>${r.score}/${r.total}</td><td>${r.pct}%</td><td>${fmtDT(r.ts)}</td><td>${r.sec ? Math.floor(r.sec / 60) + " mnt " + (r.sec % 60) + " dtk" : "—"}</td></tr>`).join("");
 const an = qs.map((q, i) => {
  const t = RES.filter(r => Array.isArray(r.answers) && r.answers.length > i), ok = t.filter(r => r.answers[i] === q.a).length, p = t.length ? Math.round(ok / t.length * 100) : null;
  return `<div class="item"><div class="main"><div class="t">${i + 1}. ${esc(q.q)} <span class="tag ${p != null && p < 50 ? "bad" : "ok"}">${p == null ? "—" : p + "% benar"}</span></div>
   <div class="opts">${q.o.map((o, j) => `<span class="${j === q.a ? "ok" : ""}">${"ABCD"[j]}. ${esc(o)}${j === q.a ? " ✓ (kunci)" : ""}</span>`).join("")}</div>${q.e ? `<div class="s"><b>Penjelasan:</b> ${esc(q.e)}</div>` : ""}</div></div>`;
 }).join("");
 $("#view").innerHTML = title("HASIL", esc(z.title), `${esc(kd(z.kind).name)} · ${qs.length} soal · ${z.minutes} menit · dibuat ${fmtDT(z.createdAt)}`) +
  `<div class="row" style="margin-bottom:12px"><button class="btn secondary small" data-act="qzBack">← Daftar latihan</button><button class="btn secondary small" data-act="qzRes" data-id="${esc(z.code)}">↻ Muat ulang</button><button class="btn small" data-act="qzShare" data-id="${esc(z.code)}">🔗 Bagikan</button></div>
  <div class="stats"><div class="stat"><b>${RES.length}</b><span>Pengerjaan</span></div><div class="stat"><b>${bs.length}</b><span>Mahasiswa</span></div><div class="stat"><b>${avg == null ? "—" : avg + "%"}</b><span>Rata-rata nilai terbaik</span></div><div class="stat"><b>${top == null ? "—" : top + "%"}</b><span>Nilai tertinggi</span></div></div>
  <div class="box"><h3>Pengerjaan mahasiswa</h3><div style="overflow:auto"><table><thead><tr><th>NAMA</th><th>SKOR</th><th>NILAI</th><th>WAKTU</th><th>DURASI</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="empty">Belum ada yang mengerjakan.</td></tr>'}</tbody></table></div></div>
  <div class="box"><h3>Kunci, penjelasan &amp; analisis per soal</h3><p class="sub">Hanya terlihat oleh tutor. Persentase dihitung dari semua pengerjaan.</p>${an}</div>`;
}

/* ---------- AKSI ---------- */
const find = c => (QZ || []).find(x => x.code === c);
QA.qzReload = () => { QZ = null; qzErr = ""; vQuiz(); };
QA.qzNew = k => { cur = { code: "", kind: k, title: "", minutes: 10, open: true, data: { questions: [], passage: "", audioUrl: "", audioScript: "" } }; mode = "edit"; qEdit = null; qImp = false; vQuiz(); };
QA.qzEdit = c => { const z = find(c); if (!z) return; cur = clone({ code: z.code, kind: z.kind, title: z.title, minutes: z.minutes, open: z.open, data: z.data }); mode = "edit"; qEdit = null; qImp = false; vQuiz(); };
QA.qzBack = () => { if (mode === "edit" && !confirm("Kembali ke daftar? Perubahan yang belum disimpan akan hilang.")) return; mode = "list"; cur = null; resQz = null; vQuiz(); };
QA.qzSave = (_i, btn) => {
 sync();
 if (String(cur.title).trim().length < 2) { alert("Isi judul latihan (min. 2 karakter)."); return; }
 if (!cur.data.questions.length) { alert("Tambahkan minimal satu soal."); return; }
 if (cur.kind === "reading" && !String(cur.data.passage || "").trim()) { alert("Teks bacaan (passage) wajib diisi."); return; }
 if (cur.kind === "listening" && !cur.data.audioUrl && !cur.data.audioScript) { alert("Isi link audio atau teks percakapan."); return; }
 if (btn) btn.disabled = true;
 L.api("quizSave", { code: cur.code, kind: cur.kind, title: cur.title.trim(), minutes: cur.minutes, open: cur.open, data: cur.data })
  .then(j => loadQz().then(() => { const isNew = !cur.code; mode = "list"; cur = null; toast("Latihan disimpan ✓"); vQuiz(); if (isNew) QA.qzShare(j.code); }))
  .catch(e => { if (btn) btn.disabled = false; alert(e.message); });
};
QA.qzQNew = () => { sync(); qEdit = "new"; vQuiz(); };
QA.qzQEdit = i => { sync(); qEdit = Number(i); vQuiz(); };
QA.qzQCancel = () => { qEdit = null; vQuiz(); };
QA.qzQSave = () => {
 const o = [0, 1, 2, 3].map(i => $("#zq-o" + i).value.trim()), q = $("#zq-q").value.trim();
 if (!q || o.some(x => !x)) { alert("Lengkapi pertanyaan dan keempat pilihan."); return; }
 const it = { q, o, a: Number($("#zq-a").value), e: $("#zq-e").value.trim(), topic: $("#zq-topic").value.trim(), ctx: $("#zq-ctx").value.trim() };
 if (qEdit === "new") cur.data.questions.push(it); else cur.data.questions[qEdit] = it;
 qEdit = null; vQuiz();
};
QA.qzQDel = i => { if (!confirm("Hapus soal ini?")) return; sync(); cur.data.questions.splice(Number(i), 1); vQuiz(); };
QA.qzQUp = i => { sync(); i = Number(i); const a = cur.data.questions; if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; } vQuiz(); };
QA.qzQDown = i => { sync(); i = Number(i); const a = cur.data.questions; if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; } vQuiz(); };
QA.qzImpToggle = () => { sync(); qImp = !qImp; vQuiz(); };
QA.qzImpRun = () => {
 const r = parseQuestions($("#zq-imp").value);
 if (!r.items.length) { alert("Tidak ada soal yang terbaca. Periksa formatnya (Q:, A) B) C) D), Answer:)."); return; }
 if (r.errs.length && !confirm(r.items.length + " soal terbaca, " + r.errs.length + " blok dilewati (blok ke-" + r.errs.join(", ") + ") karena tidak lengkap. Lanjutkan impor?")) return;
 r.items.forEach(it => cur.data.questions.push(it));
 qImp = false; toast(r.items.length + " soal diimpor"); vQuiz();
};
QA.qzToggle = c => { const z = find(c); if (!z) return; L.api("quizOpen", { code: c, open: !z.open }).then(() => loadQz()).then(() => { toast(z.open ? "Latihan dibuka" : "Latihan ditutup"); vQuiz(); }).catch(e => alert(e.message)); };
QA.qzDel = c => { const z = find(c); if (!z || !confirm("Hapus latihan \"" + z.title + "\" beserta seluruh hasil pengerjaannya? Tidak bisa dibatalkan.")) return; L.api("quizDelete", { code: c }).then(() => loadQz()).then(() => { toast("Latihan dihapus"); vQuiz(); }).catch(e => alert(e.message)); };
QA.qzRes = c => {
 const z = find(c); if (!z) return;
 L.api("quizResults", { code: c }).then(j => { RES = j.rows || []; resQz = z; mode = "res"; vQuiz(); }).catch(e => alert(e.message));
};
QA.qzShare = c => {
 const z = find(c); if (!z) return; const u = quizUrl(c);
 modal(`<h3>Bagikan latihan</h3><p class="sub"><b>${esc(z.title)}</b> · ${((z.data || {}).questions || []).length} soal · ${z.minutes} menit</p>
  ${z.open ? "" : '<div class="note" style="background:#fff3f4;color:#8f2234">Latihan ini sedang <b>ditutup</b>. Buka dulu agar mahasiswa bisa mengerjakan.</div>'}
  <div class="box"><h3>Opsi 1 · Tautan</h3><input id="zs-link" readonly value="${esc(u)}" style="width:100%" onclick="this.select()">
   <div class="row" style="margin-top:8px"><button class="btn small" data-act="qzCopy" data-id="${esc(c)}">Salin tautan</button><a class="btn secondary small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Latihan: " + z.title + "\n" + u)}">Kirim lewat WhatsApp</a></div></div>
  <div class="box"><h3>Opsi 2 · QR</h3><div id="zs-qr"></div><div class="row"><button class="btn small" data-act="qzQr" data-id="${esc(c)}">▦ Tampilkan QR</button><button class="btn secondary small" data-act="qzQrDl" data-id="${esc(c)}">⬇ Unduh QR</button></div></div>
  <p class="hint">Mahasiswa membuka tautan/QR, login di platform, lalu latihan langsung terbuka. Mereka tidak melihat kunci maupun penjelasan.</p>
  <div class="row"><button class="btn secondary" data-act="qzClose">Tutup</button></div>`, null, true);
};
QA.qzClose = () => closeModal();
QA.qzCopy = c => { const u = quizUrl(c); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast("Tautan disalin ✓")).catch(() => prompt("Salin tautan ini:", u)); };
const qrOf = c => { const z = find(c); return qrCanvas(quizUrl(c), z ? z.title : "Latihan", { t: "LATIHAN TUTOR", c: "#1d6fd0" }); };
QA.qzQr = c => { const box = $("#zs-qr"); if (!box) return; try { const cv = qrOf(c); cv.style.cssText = "width:200px;max-width:100%;border:2px solid #1d6fd0;border-radius:10px;display:block;margin:0 0 10px"; box.innerHTML = ""; box.appendChild(cv); } catch (e) { alert("Gagal membuat QR."); } };
QA.qzQrDl = c => { const a = document.createElement("a"); a.href = qrOf(c).toDataURL("image/png"); a.download = "qr-latihan-" + c + ".png"; document.body.appendChild(a); a.click(); a.remove(); };
const _render = window.render;
window.render = function () {
 if (tab === "quiz") {
  buildTabs();
  try { window.vQuiz(); }
  catch (e) { $("#view").innerHTML = '<div class="note" style="background:#fff3f4;color:#8f2234">⚠️ Galat: ' + esc(e.message) + '</div>'; console.error(e); }
  return;
 }
 _render();
};
Object.assign(A, QA);
})();
