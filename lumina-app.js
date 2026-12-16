/* Penghubung ke aplikasi Android Lumina (hanya aktif di dalam aplikasi; di browser biasa tidak melakukan apa-apa).
   Memberi tahu aplikasi: siapa yang login, apakah mahasiswa, dan topik notifikasi apa yang perlu diikuti. */
(function () {
  var A = window.LuminaApp;
  if (!A || typeof A.session !== "function") return;
  var last = null, wait = 0;
  function tick() {
    var L = window.Lumina, s = null;
    try { s = L && L.getSession && L.getSession(); } catch (e) {}
    var key = s && s.user ? String(s.user) + "|" + (s.type || "") : "";
    if (key === last || Date.now() < wait) return;
    if (!key) { last = key; try { A.session(""); } catch (e) {} return; }
    last = key;
    L.api("pushTopics").then(function (r) {
      if (last !== key) return;
      try { A.session(JSON.stringify({ user: s.user, student: !!r.student, topics: r.topics || [] })); } catch (e) {}
    }).catch(function () { last = null; wait = Date.now() + 30000; });   /* gagal (offline/sesi habis): coba lagi 30 dtk kemudian */
  }
  setInterval(tick, 3000);
  tick();
})();
