/* Mesin hitung premi JKNMP.
   Rumus sama dengan fungsi hitung_premi() di Kalkulator_Premi_JKNMP.R (Subbab 3.3, 3.4, dan 3.10).
   File ini tidak menyentuh halaman, jadi bisa diuji terpisah dengan Node. */
(function (root) {
  "use strict";

  // Laju PHK (Subbab 3.4): m = jumlah d / jumlah L per kelompok, lalu λ = w·m_krisis + (1 − w)·m_normal
  function lajuPHK(phk, w) {
    var s = { normal: { d: 0, L: 0 }, krisis: { d: 0, L: 0 } };
    phk.forEach(function (b) { s[b.kelompok].d += b.d; s[b.kelompok].L += b.L; });
    var mNormal = s.normal.d / s.normal.L;
    var mKrisis = s.krisis.d / s.krisis.L;
    return { mNormal: mNormal, mKrisis: mKrisis, lambda: w * mKrisis + (1 - w) * mNormal };
  }

  // Faktor diskonto v̄_t, t = 0, ..., 100.
  // "C" = Bayesian penuh, "B" = CIR plug-in, "T" = suku bunga tetap i dengan v_t = e^(−i t)
  function faktorDiskonto(data, jenis, i) {
    if (jenis === "C") return data.vC;
    if (jenis === "B") return data.vB;
    var v = [];
    for (var t = 0; t < data.vC.length; t++) v.push(Math.exp(-i * t));
    return v;
  }

  // m = { x, y, r, B, Z1, q, lambda, v, g }
  //   x usia masuk, y usia akhir bayar premi, r usia pensiun (x < y <= r)
  //   B manfaat per tahun (rupiah hari ini), Z1 santunan meninggal setelah pensiun
  //   q peluang kematian usia 0 sampai ω, lambda laju PHK, v faktor diskonto, g kenaikan manfaat B per tahun
  function hitungPremi(m) {
    var q = m.q, v = m.v, x = m.x, y = m.y, r = m.r;
    var omega = q.length - 1;                       // usia tertinggi (q = 1)
    var Tt = omega - x;                             // t = 0, ..., Tt
    if (!(x < y && y <= r && r <= omega)) throw new Error("Harus x < y <= r <= " + omega);
    if (v.length < Tt + 2) throw new Error("Horizon faktor diskonto kurang panjang");

    // Peluang transisi satu tahun pada usia x + t
    var qx = [], p00 = [], p01 = [], p11 = [], ct = [];
    for (var t = 0; t <= Tt; t++) {
      var usia = x + t;
      var mu = -Math.log(1 - q[usia]);              // Infinity pada usia ω
      var lam = usia < r ? m.lambda : 0;            // PHK hanya sebelum usia pensiun
      qx.push(q[usia]);
      p00.push(Math.exp(-(mu + lam)));
      p01.push(Math.exp(-mu) * (1 - Math.exp(-lam)));
      p11.push(1 - q[usia]);
      ct.push(Math.min(t + 1, y - x));              // banyak premi yang sudah dibayar
    }

    // Rekursi Chapman–Kolmogorov: tp00, tp01, dan R_t (bobot premi yang dikembalikan di status PHK)
    var tp00 = [1], tp01 = [0], Rt = [0];
    for (t = 0; t <= Tt; t++) {
      tp00.push(tp00[t] * p00[t]);
      tp01.push(tp00[t] * p01[t] + tp01[t] * p11[t]);
      Rt.push(Rt[t] * p11[t] + ct[t] * tp00[t] * p01[t]);
    }

    var anuitas = 0, K1b = 0, KZ3 = 0, K2a = 0, EPV1a = 0, EPV2b = 0;
    for (t = 0; t <= Tt; t++) {
      var vt = v[t], vt1 = v[t + 1];
      if (t < y - x) anuitas += vt * tp00[t];                      // NTA anuitas premi
      if (t < r - x) {
        K1b += ct[t] * vt1 * tp00[t] * qx[t];                      // EPV1(b) / P
        KZ3 += vt1 * tp00[t] * p01[t];                             // EPV[Z3] / P
        K2a += vt1 * Rt[t] * qx[t];                                // EPV2(a) / P
      } else {
        var manfaat = m.B * Math.pow(1 + m.g, t) * vt + m.Z1 * vt1 * qx[t];
        EPV1a += tp00[t] * manfaat;
        EPV2b += tp01[t] * manfaat;
      }
    }
    var K = K1b + KZ3 + K2a, M = EPV1a + EPV2b;
    return {
      anuitas: anuitas, K1b: K1b, KZ3: KZ3, K2a: K2a, K: K,
      EPV1a: EPV1a, EPV2b: EPV2b, M: M,
      syarat: anuitas > K,
      P: anuitas > K ? M / (anuitas - K) : NaN
    };
  }

  var API = { lajuPHK: lajuPHK, faktorDiskonto: faktorDiskonto, hitungPremi: hitungPremi };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.HITUNG_JKNMP = API;
})(this);
