/* Penghubung halaman dengan mesin hitung (perhitungan.js) dan data (data.js). */
(function () {
  "use strict";

  var D = window.DATA_JKNMP;
  var H = window.HITUNG_JKNMP;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Format dan baca angka (format Indonesia) ----------
  var ribuan = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
  function rupiah(n) { return "Rp" + ribuan.format(Math.round(n)); }
  function persen(n, desimal) {
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: desimal }).format(n) + "%";
  }
  function bacaBulat(teks) {
    teks = teks.trim();
    return /^\d+$/.test(teks) ? Number(teks) : NaN;
  }
  function bacaDesimal(teks) {
    teks = teks.trim().replace(",", ".");
    return teks === "" || isNaN(Number(teks)) ? NaN : Number(teks);
  }
  function bacaRupiah(teks) {
    var angka = teks.replace(/\D/g, "");
    return angka === "" ? null : Number(angka);
  }
  function rapikanRupiah(el) {
    var n = bacaRupiah(el.value);
    if (n !== null) el.value = ribuan.format(n);
  }
  function pilihan(nama) {
    var el = document.querySelector('input[name="' + nama + '"]:checked');
    return el ? el.value : null;
  }

  // ---------- Nilai awal pengaturan lanjutan (asumsi skripsi) ----------
  var W_AWAL = Math.round(D.wAwal * 10000) / 100;                  // 20 (%), dibulatkan supaya tepat 20
  var TEKS_THETA = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 }).format(D.thetaTilde * 100);
  var iTetapDiubah = false;   // selama belum diubah, suku bunga tetap memakai median θ tanpa pembulatan

  function baca() {
    return {
      kelas: pilihan("kelas"),
      jk: pilihan("jk"),
      x: bacaBulat($("x").value),
      y: bacaBulat($("y").value),
      r: bacaBulat($("r").value),
      Z1: bacaRupiah($("z1").value),
      w: bacaDesimal($("w").value),
      bunga: pilihan("bunga"),
      i: iTetapDiubah ? bacaDesimal($("i-tetap").value) : D.thetaTilde * 100,
      g: bacaDesimal($("g").value),
      iuran: bacaRupiah($("iuran").value)
    };
  }

  function periksa(m) {
    var galat = [], salah = {};
    if (isNaN(m.x) || isNaN(m.y) || isNaN(m.r)) {
      galat.push("Usia x, y, dan r harus bilangan bulat.");
      salah.x = isNaN(m.x); salah.y = isNaN(m.y); salah.r = isNaN(m.r);
    } else {
      if (m.x < 15) { galat.push("Usia masuk minimal 15 tahun."); salah.x = true; }
      if (m.y <= m.x) { galat.push("Usia akhir bayar premi harus lebih besar dari usia masuk."); salah.x = salah.y = true; }
      if (m.r < m.y) { galat.push("Usia pensiun tidak boleh lebih kecil dari usia akhir bayar premi."); salah.y = salah.r = true; }
      if (m.r > 110) { galat.push("Usia pensiun paling tinggi 110 tahun."); salah.r = true; }
    }
    if (m.Z1 === null) { galat.push("Isi santunan Z1 (boleh 0)."); salah.z1 = true; }
    if (!(m.w >= 0 && m.w <= 100)) { galat.push("Bobot w harus antara 0% dan 100%."); salah.w = true; }
    if (m.bunga === "T" && !(m.i >= 0 && m.i <= 30)) { galat.push("Suku bunga tetap harus antara 0% dan 30%."); salah["i-tetap"] = true; }
    if (!(m.g >= 0 && m.g <= 20)) { galat.push("Kenaikan manfaat g harus antara 0% dan 20%."); salah.g = true; }
    ["x", "y", "r", "z1", "w", "i-tetap", "g"].forEach(function (id) {
      $(id).setAttribute("aria-invalid", salah[id] ? "true" : "false");
    });
    return galat;
  }

  // ---------- Tanda "memakai pengaturan lanjutan" ----------
  function tampilkanTanda(m) {
    var beda = [];
    if (m.w !== W_AWAL) beda.push(isNaN(m.w) ? "bobot w" : "bobot w " + persen(m.w, 2));
    if (m.bunga === "B") beda.push("suku bunga CIR plug-in");
    if (m.bunga === "T") beda.push(isNaN(m.i) ? "suku bunga tetap" : "suku bunga tetap " + persen(m.i, 4));
    if (m.g !== 0) beda.push(isNaN(m.g) ? "kenaikan manfaat g" : "kenaikan manfaat g " + persen(m.g, 2));
    if (m.iuran !== null) beda.push("iuran " + rupiah(m.iuran) + " per bulan");
    $("tanda").hidden = beda.length === 0;
    $("tanda-isi").textContent = beda.join(", ");
  }

  // ---------- Hitung dan tampilkan ----------
  function tampilkanGalat(pesan) {
    $("premi").textContent = "–";
    $("premi-kecil").textContent = "–";
    $("galat").innerHTML = "";
    pesan.forEach(function (p) {
      var el = document.createElement("p");
      el.textContent = p;
      $("galat").appendChild(el);
    });
    $("galat").hidden = false;
    $("rincian").hidden = true;
  }

  function hitung() {
    var m = baca();
    var iuranKelas = D.iuranKelas[m.kelas];
    $("iuran").placeholder = ribuan.format(iuranKelas) + " (ikut kelas " + m.kelas + ")";
    $("i-tetap").disabled = m.bunga !== "T";
    tampilkanTanda(m);

    var lambda = m.w >= 0 && m.w <= 100 ? H.lajuPHK(D.phk, m.w / 100).lambda : NaN;
    $("info-lambda").textContent = isNaN(lambda) ? "" : "Laju PHK λ = " + persen(lambda * 100, 4) + " per tahun";

    var galat = periksa(m);
    if (galat.length) return tampilkanGalat(galat);

    var iuranBulan = m.iuran !== null ? m.iuran : iuranKelas;
    var g = m.g / 100;
    var h = H.hitungPremi({
      x: m.x, y: m.y, r: m.r,
      B: 12 * iuranBulan, Z1: m.Z1, g: g,
      q: D.q[m.jk], lambda: lambda,
      v: H.faktorDiskonto(D, m.bunga, m.i / 100)
    });
    if (!h.syarat) return tampilkanGalat(["Premi tidak dapat dihitung untuk kombinasi ini."]);

    var n = m.y - m.x;
    $("premi").textContent = rupiah(h.P);
    $("premi-kecil").textContent = rupiah(h.P);
    $("dibayar").textContent = n === 1 ? "1 kali, usia " + m.x : n + " kali, usia " + m.x + " sampai " + (m.y - 1);
    $("total").textContent = rupiah(h.P * n);
    $("bulanan").textContent = rupiah(h.P / 12) + " per bulan";
    $("label-manfaat").textContent = "Manfaat mulai usia " + m.r;
    $("manfaat").textContent = g === 0
      ? rupiah(iuranBulan) + " per bulan"
      : rupiah(iuranBulan * Math.pow(1 + g, m.r - m.x)) + " per bulan, naik " + persen(m.g, 2) + " per tahun";
    $("galat").hidden = true;
    $("rincian").hidden = false;
  }

  // ---------- Panel pengaturan lanjutan ----------
  function aturPanel(buka) {
    $("kartu-lanjutan").hidden = !buka;
    $("halaman").classList.toggle("terbuka", buka);
    $("buka-lanjutan").setAttribute("aria-expanded", String(buka));
    $("buka-lanjutan").textContent = buka ? "Tutup pengaturan lanjutan" : "Pengaturan lanjutan";
  }

  function reset() {
    $("w").value = String(W_AWAL);
    document.querySelector('input[name="bunga"][value="C"]').checked = true;
    $("i-tetap").value = TEKS_THETA;
    iTetapDiubah = false;
    $("g").value = "0";
    $("iuran").value = "";
    hitung();
  }

  // ---------- Pasang event ----------
  ["form-utama", "form-lanjutan"].forEach(function (id) {
    $(id).addEventListener("input", hitung);
    $(id).addEventListener("change", hitung);
    $(id).addEventListener("submit", function (e) { e.preventDefault(); });
  });
  $("i-tetap").addEventListener("input", function () { iTetapDiubah = true; });
  ["z1", "iuran"].forEach(function (id) {
    $(id).addEventListener("blur", function () { rapikanRupiah($(id)); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-reset]"), function (tombol) {
    tombol.addEventListener("click", reset);
  });
  $("buka-lanjutan").addEventListener("click", function () {
    var buka = $("kartu-lanjutan").hidden;
    aturPanel(buka);
    if (buka) $("w").focus();
  });
  $("tutup-lanjutan").addEventListener("click", function () {
    aturPanel(false);
    $("buka-lanjutan").focus();
  });

  $("i-tetap").value = TEKS_THETA;
  hitung();
})();
