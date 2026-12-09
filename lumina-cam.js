/* Lumina Cam — pengawasan kamera + layar KHUSUS Pre-Test.
   Dimuat di index.html SEBELUM lumina-pretest.js:  <script src="lumina-cam.js"></script>
   API: LuminaCam.start({level}) -> Promise<boolean>, LuminaCam.stop(), LuminaCam.active() */
(function () {
"use strict";
var L = window.Lumina, S = null;
var css = document.createElement("style");
css.textContent =
".lc-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.78);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}" +
".lc-box{background:#fff;color:#1c2536;border-radius:16px;max-width:460px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.35)}" +
".lc-box h3{margin:0 0 8px;font-size:18px}.lc-box p,.lc-box li{font-size:13.5px;line-height:1.55;margin:6px 0}.lc-box ul{padding-left:18px;margin:8px 0}" +
".lc-err{background:#fff1f2;color:#9f1239;border-radius:9px;padding:9px 11px;font-size:13px;margin:10px 0}" +
".lc-row{display:flex;gap:10px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}" +
".lc-b{border:0;border-radius:10px;padding:10px 16px;font-weight:700;font-size:14px;cursor:pointer;background:#1d5fb8;color:#fff}.lc-b.s{background:#eef1f6;color:#33415c}" +
".lc-pv{position:fixed;left:10px;bottom:10px;z-index:2147482000;width:132px;border-radius:10px;overflow:hidden;background:#0f172a;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35);pointer-events:none;display:none;font-size:11px}" +
".lc-pv.on{display:block;animation:lcin .3s}@keyframes lcin{from{opacity:0}to{opacity:1}}" +
".lc-pv video{width:100%;height:99px;object-fit:cover;transform:scaleX(-1);display:block;background:#000}" +
".lc-pv .t{padding:5px 8px;line-height:1.35}.lc-pv.bg video{display:none}.lc-pv.bg .t{padding:9px 10px}" +
".lc-pv i{position:absolute;top:6px;right:6px;width:9px;height:9px;border-radius:50%;background:#e11d48;animation:lcb 1.4s infinite}.lc-pv.bg i{display:none}@keyframes lcb{50%{opacity:.25}}";
document.head.appendChild(css);

function mobile() { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform)); }
function canScreen() { return false; }   // rekam layar dibatalkan; diganti: pindah tab = tes dihentikan
function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstChild; }
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

function consent(err, pol, info) {
  return new Promise(function (res) {
    var cam = pol.camera, intro = cam ? (pol.photo ? "<b>kamera Anda aktif dan aktivitas tersimpan</b> untuk diperiksa oleh tutor." : "<b>kamera Anda akan menyala</b>.") : "";
    var o = el('<div class="lc-ov"><div class="lc-box"><h3>Pengawasan Pre-Test</h3>' +
      '<p>Pre-Test ini diawasi.' + (cam ? ' Selama tes berlangsung, ' + intro : '') + '</p><ul>' +
      (cam ? '<li>Pastikan wajah Anda terlihat jelas dan Anda mengerjakan sendiri.</li>' : '') +
      (pol.lock ? '<li><b>Jangan berpindah tab, jendela, atau aplikasi</b> selama tes. Jika berpindah, tes akan dihentikan otomatis dan jawaban yang sudah terisi dikirim.</li>' : '') +
      (cam ? '<li>Jangan menutup kamera sebelum tes selesai.</li>' : '') +
      '</ul>' +
      (err ? '<div class="lc-err">' + esc(err) + '</div>' : '') +
      (info || !cam ? '' : '<p>Tanpa izin kamera, tes tidak dapat dimulai.</p>') +
      '<div class="lc-row"><button class="lc-b s" data-no>' + (info ? 'Tutup' : 'Batal') + '</button>' + (info ? '' : '<button class="lc-b" data-ok>' + (cam ? 'Setuju &amp; Mulai' : 'Mengerti &amp; Mulai') + '</button>') + '</div></div></div>');
    if (info) { o.querySelector("h3").textContent = "Belum dapat memulai"; o.querySelectorAll("p,ul").forEach(function (x) { x.remove(); }); }
    o.querySelector("[data-no]").onclick = function () { o.remove(); res(false); };
    var okb = o.querySelector("[data-ok]"); if (okb) okb.onclick = function () { o.remove(); res(true); };
    document.body.appendChild(o);
  });
}

function getCam() {
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
}
function getScr() {
  return navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor" }, audio: false }).then(function (st) {
    var ds = st.getVideoTracks()[0].getSettings().displaySurface;
    if (ds && ds !== "monitor") { st.getTracks().forEach(function (t) { t.stop(); }); throw new Error("Anda memilih satu " + (ds === "browser" ? "tab" : "jendela") + ". Ulangi dan pilih Seluruh Layar (Entire Screen)."); }
    return st;
  });
}
function mkVideo(stream, visible) {
  var v = document.createElement("video"); v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.srcObject = stream;
  v.style.cssText = visible ? "" : "position:fixed;left:-9999px;width:2px;height:2px;opacity:0";
  if (!visible) document.body.appendChild(v);
  var p = v.play(); if (p && p.catch) p.catch(function () {});
  return v;
}
function shot(video, maxW, q) {
  var w = video.videoWidth, h = video.videoHeight; if (!w || !h) return null;
  var k = Math.min(1, maxW / w), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
  try { return c.toDataURL("image/jpeg", q); } catch (e) { return null; }
}
function send(kind, img) {
  if (!S || !S.sid || !S.photo || !img) return;
  L.api("camSave", { sid: S.sid, level: S.level, kind: kind, img: img }).catch(function () {
    setTimeout(function () { if (S) L.api("camSave", { sid: S.sid, level: S.level, kind: kind, img: img }).catch(function () {}); }, 4000);
  });
}
function event(note) { if (S && S.sid) L.api("camEvent", { sid: S.sid, level: S.level, note: note }).catch(function () {}); }
function snap() {
  if (!S || !S.photo) return;
  if (S.cv) send("cam", shot(S.cv, 320, 0.5));
  if (S.sv) setTimeout(function () { send("scr", shot(S.sv, 800, 0.5)); }, 700);
}
function loop() {
  if (!S) return;
  var base = (S.sec || 45) * 1000, wait = base * (0.7 + Math.random() * 0.6);   // selang diacak ±30% agar tidak bisa ditebak
  S.timer = setTimeout(function () { snap(); loop(); }, wait);
}
/* pop-up kamera: tampil sebentar (bawaan 20 dtk), lalu tulisan "bekerja di balik layar", lalu hilang sampai kemunculan berikutnya */
function pvCycle() {
  if (!S || !S.pvBox) return;
  var s = S, b = s.pvBox, t = b.querySelector(".t");
  b.classList.remove("bg"); t.textContent = "Kamera aktif"; b.classList.add("on");
  s.pvT1 = setTimeout(function () {
    if (S !== s) return; b.classList.add("bg"); t.textContent = "Kamera bekerja di balik layar";
    s.pvT2 = setTimeout(function () {
      if (S !== s) return; b.classList.remove("on", "bg");
      s.pvT3 = setTimeout(function () { if (S === s) pvCycle(); }, Math.max(1000, s.pvEvery - s.pvSec - 3000));
    }, 3000);
  }, s.pvSec);
}
function watchTracks() {
  [["cam", S.cs, "Kamera"], ["scr", S.ss, "Layar"]].forEach(function (x) {
    if (!x[1]) return;
    x[1].getVideoTracks()[0].addEventListener("ended", function () {
      if (!S || S.stopping) return;
      event(x[2] + " berhenti dibagikan"); block(x[0], x[2]);
    });
  });
}
function block(which, label) {
  if (!S || S.ov) return;
  var o = S.ov = el('<div class="lc-ov" style="z-index:2147483600"><div class="lc-box"><h3>Pengawasan terhenti</h3><p>' + esc(label) + ' tidak lagi aktif. Aktifkan kembali untuk melanjutkan tes. Waktu tes tetap berjalan.</p><div class="lc-err" data-e hidden></div><div class="lc-row"><button class="lc-b" data-re>Aktifkan kembali</button></div></div></div>');
  o.querySelector("[data-re]").onclick = function () {
    var e = o.querySelector("[data-e]");
    (which === "cam" ? getCam() : getScr()).then(function (st) {
      if (!S) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      if (which === "cam") { S.cs = st; S.cv.srcObject = st; if (S.pv) S.pv.srcObject = st; }
      else { S.ss = st; S.sv.srcObject = st; }
      watchTracks(); o.remove(); S.ov = null; event(label + " aktif kembali"); setTimeout(snap, 1200);
    }).catch(function (err) { e.hidden = false; e.textContent = (err && err.message) || "Gagal mengaktifkan."; });
  };
  document.body.appendChild(o);
}
function onVis() {
  if (!S || !S.lock || !S.sid || !document.hidden) return;
  var s = S, cb = s.onLeave;
  L.api("camLeave", { sid: s.sid, level: s.level, note: "Berpindah tab/jendela, tes dihentikan" }).catch(function () {});
  cleanup();
  if (cb) cb();
}
function cleanup() {
  if (!S) return; var s = S; s.stopping = true; S = null;
  clearTimeout(s.timer); clearTimeout(s.pvT1); clearTimeout(s.pvT2); clearTimeout(s.pvT3); document.removeEventListener("visibilitychange", onVis);
  [s.cs, s.ss].forEach(function (st) { if (st) st.getTracks().forEach(function (t) { t.stop(); }); });
  [s.cv, s.sv].forEach(function (v) { if (v && v.parentNode) v.remove(); });
  if (s.pvBox) s.pvBox.remove(); if (s.ov) s.ov.remove();
}

function start(opts) {
  opts = opts || {};
  if (S) return Promise.resolve(true);
  var pol = opts.policy || { camera: true, photo: true, lock: true };
  pol = { camera: !!pol.camera, photo: !!pol.photo, lock: !!pol.lock, camSec: pol.camSec, pvEvery: pol.pvEvery, pvSec: pol.pvSec };
  if (pol.camera && !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
    return consent("Browser ini tidak mendukung kamera, atau halaman tidak dibuka lewat https. Gunakan Chrome/Safari terbaru.", { camera: false, lock: false }, true).then(function () { return false; });
  }
  function attempt(err) {
    return consent(err, pol).then(function (ok) {
      if (!ok) return false;
      var cs = null;
      return (pol.camera ? getCam() : Promise.resolve(null)).then(function (c) {
        cs = c;
        return (pol.photo || pol.lock) ? L.api("camStart", { level: opts.level, mobile: mobile() }) : { sid: null, sec: pol.camSec, pvEvery: pol.pvEvery, pvSec: pol.pvSec };
      }).then(function (j) {
        S = { sid: j.sid, sec: j.sec, level: opts.level, cs: cs, ss: null, onLeave: opts.onLeave, photo: pol.photo && !!cs, lock: pol.lock };
        if (cs) {
          S.cv = mkVideo(cs, false); S.sv = null;
          var box = el('<div class="lc-pv"><i></i><div class="t">Kamera aktif</div></div>'); S.pvBox = box; S.pv = mkVideo(cs, true); box.insertBefore(S.pv, box.firstChild);
          document.body.appendChild(box);
          S.pvEvery = Math.max(1, Number(j.pvEvery) || 30) * 60000; S.pvSec = Math.max(3, Number(j.pvSec) || 20) * 1000; pvCycle();
          watchTracks();
          if (S.photo) { setTimeout(snap, 3500); loop(); }
        }
        if (pol.lock) document.addEventListener("visibilitychange", onVis);
        return true;
      }).catch(function (e) {
        if (cs) cs.getTracks().forEach(function (t) { t.stop(); });
        var n = e && e.name, m = (e && e.message) || "";
        if (/^LOCK:/.test(m)) { return consent(m.slice(5), { camera: false, lock: false }, true).then(function () { return false; }); }
        if (n === "NotAllowedError" || n === "SecurityError") m = "Izin ditolak. Izinkan kamera lalu coba lagi.";
        else if (n === "NotFoundError") m = "Kamera tidak ditemukan di perangkat ini.";
        else if (n === "NotReadableError") m = "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
        else if (!m) m = "Gagal memulai pengawasan.";
        return attempt(m);
      });
    });
  }
  return attempt("");
}
function stop(note) {
  if (!S) return;
  var s = S; if (s.sid) L.api("camEnd", { sid: s.sid, level: s.level, note: note || "selesai" }).catch(function () {});
  cleanup();
}
window.LuminaCam = { start: start, stop: stop, active: function () { return !!S; } };
})();
