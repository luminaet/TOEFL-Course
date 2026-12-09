/* Lumina CamView — tampilan hasil pengawasan Pre-Test untuk admin & tutor.
   Dimuat setelah lumina-core.js.  Pakai: LuminaCamView.open()  */
(function () {
"use strict";
var L = window.Lumina, root = null, LV = { easy: "Easy", medium: "Medium", hard: "Hard" };
var css = document.createElement("style");
css.textContent =
".cv-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.6);display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto;font-family:inherit}" +
".cv-bx{background:#fff;color:#1c2536;border-radius:14px;width:100%;max-width:880px;padding:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}" +
".cv-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.cv-h h3{margin:0;font-size:16px}" +
".cv-b{border:0;border-radius:9px;padding:7px 12px;font-weight:700;font-size:12.5px;cursor:pointer;background:#1d5fb8;color:#fff}.cv-b.s{background:#eef1f6;color:#33415c}" +
".cv-t{width:100%;border-collapse:collapse;font-size:12.5px}.cv-t th{text-align:left;color:#64748b;font-size:11px;padding:6px 8px;border-bottom:1px solid #e5e9f0}.cv-t td{padding:6px 8px;border-bottom:1px solid #eef1f6}" +
".cv-t tr[data-s]{cursor:pointer}.cv-t tr[data-s]:hover{background:#f5f8fd}" +
".cv-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:10px 0}" +
".cv-g .c{border:1px solid #e5e9f0;border-radius:9px;overflow:hidden;background:#f1f4f9;cursor:zoom-in;min-height:70px}.cv-g img{width:100%;display:block}" +
".cv-g .c small{display:block;padding:3px 6px;font-size:10.5px;color:#475569;background:#fff}" +
".cv-ev{font-size:12.5px;margin:3px 0}.cv-ev b{color:#9f1239}.cv-m{font-size:12px;color:#64748b;margin:6px 0}" +
".cv-z{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:10px}.cv-z img{max-width:100%;max-height:100%}";
document.head.appendChild(css);
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function fd(ts) { var d = new Date(ts), p = function (n) { return (n < 10 ? "0" : "") + n; }; return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); }
function ft(ts) { var d = new Date(ts), p = function (n) { return (n < 10 ? "0" : "") + n; }; return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); }
function close() { if (root) { root.remove(); root = null; } }
function shell(title, back) {
  if (!root) { root = document.createElement("div"); root.className = "cv-ov"; document.body.appendChild(root); root.onclick = function (e) { if (e.target === root) close(); }; }
  root.innerHTML = '<div class="cv-bx"><div class="cv-h"><h3>' + esc(title) + '</h3><div>' + (back ? '<button class="cv-b s" data-back>← Daftar</button> ' : '') + '<button class="cv-b s" data-x>Tutup</button></div></div><div data-body><div class="cv-m">Memuat…</div></div></div>';
  root.querySelector("[data-x]").onclick = close;
  var bk = root.querySelector("[data-back]"); if (bk) bk.onclick = list;
  return root.querySelector("[data-body]");
}
function zoom(src) { var z = document.createElement("div"); z.className = "cv-z"; z.innerHTML = '<img src="' + src + '">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); }
function list() {
  var b = shell("Pengawasan Pre-Test", false);
  L.api("camList", {}).then(function (j) {
    var S = j.sessions || [], me = L.getSession();
    var h = '<div class="cv-m">Klik satu baris untuk melihat foto kamera/layar dan kejadiannya. Foto disimpan ' + esc(j.cfg && j.cfg.days) + ' hari lalu dihapus otomatis.</div>';
    h += '<div style="overflow:auto"><table class="cv-t"><thead><tr><th>Mahasiswa</th><th>Level</th><th>Mulai</th><th>Kamera</th><th>Kejadian</th><th>Status</th></tr></thead><tbody>' +
      (S.length ? S.map(function (s) {
        return '<tr data-s="' + esc(s.sid) + '" data-n="' + esc(s.name) + '"><td>' + esc(s.name) + '<br><span class="cv-m">' + esc(s.user) + '</span></td><td>' + esc(LV[s.level] || s.level) + '</td><td>' + fd(s.start) + '</td><td>' + s.cam + '</td><td>' + (s.ev ? '<b style="color:#9f1239">' + s.ev + '</b>' : 0) + '</td><td>' + (s.end ? "Selesai" : "Tanpa penutupan") + '</td></tr>';
      }).join("") : '<tr><td colspan="7" class="cv-m">Belum ada sesi pengawasan.</td></tr>') + '</tbody></table></div>';
    if (me && me.role === "admin") h += '<div class="cv-m" style="margin-top:12px">Pengaturan (admin): selang foto <input id="cv-sec" type="number" min="15" max="300" value="' + esc(j.cfg.sec) + '" style="width:64px"> detik · simpan <input id="cv-days" type="number" min="1" max="365" value="' + esc(j.cfg.days) + '" style="width:64px"> hari <button class="cv-b" data-save>Simpan</button> <span data-ok></span></div>';
    b.innerHTML = h;
    b.querySelectorAll("tr[data-s]").forEach(function (tr) { tr.onclick = function () { detail(tr.dataset.s, tr.dataset.n); }; });
    var sv = b.querySelector("[data-save]");
    if (sv) sv.onclick = function () {
      L.api("camCfgSet", { sec: b.querySelector("#cv-sec").value, days: b.querySelector("#cv-days").value }).then(function () { b.querySelector("[data-ok]").textContent = "Tersimpan ✓"; }).catch(function (e) { alert(e.message); });
    };
  }).catch(function (e) { b.innerHTML = '<div class="cv-m" style="color:#9f1239">' + esc(e.message) + '</div>'; });
}
function detail(sid, name) {
  var b = shell("Aktivitas: " + (name || ""), true);
  L.api("camList", { sid: sid }).then(function (j) {
    var it = j.items || [], ph = it.filter(function (x) { return x[1] === "cam" || x[1] === "scr"; }), ev = it.filter(function (x) { return x[1] === "event"; });
    var h = '<div class="cv-m">Kejadian (' + ev.length + ')</div>' + (ev.length ? ev.map(function (x) { return '<div class="cv-ev"><b>' + ft(x[0]) + '</b> ' + esc(x[3]) + '</div>'; }).join("") : '<div class="cv-ev">Tidak ada kejadian mencurigakan tercatat.</div>');
    h += '<div class="cv-m">Foto (' + ph.length + ') — kamera dan layar, urut waktu. Klik untuk memperbesar.</div><div class="cv-g" data-g></div>';
    b.innerHTML = h;
    var g = b.querySelector("[data-g]"), q = ph.slice(), busy = 0;
    ph.forEach(function (x) {
      var c = document.createElement("div"); c.className = "c"; c.innerHTML = '<small>' + ft(x[0]) + ' · ' + (x[1] === "cam" ? "Kamera" : "Layar") + '</small>'; g.appendChild(c); x.c = c;
    });
    function pump() {
      while (busy < 3 && q.length) {
        var x = q.shift(); busy++;
        (function (x) {
          L.api("camGet", { fileId: x[2] }).then(function (r) {
            var im = document.createElement("img"); im.src = r.img; im.onclick = function () { zoom(r.img); }; x.c.insertBefore(im, x.c.firstChild);
          }).catch(function () { x.c.insertAdjacentHTML("afterbegin", '<div class="cv-m" style="padding:6px">dihapus</div>'); }).then(function () { busy--; if (root) pump(); });
        })(x);
      }
    }
    pump();
  }).catch(function (e) { b.innerHTML = '<div class="cv-m" style="color:#9f1239">' + esc(e.message) + '</div>'; });
}
window.LuminaCamView = { open: list };
})();
