"""Membuat ulang js/data.js dari Kalkulator_Premi_JKNMP.xlsx dan faktor_diskonto_skenario.csv.

Pakai kalau TMPI, data PHK, atau faktor diskonto berubah (misalnya setelah Bayesian_CIR_bulanan.Rmd
dijalankan ulang). Butuh Python 3 dan paket openpyxl (pip install openpyxl).

    python alat/perbarui_data.py Kalkulator_Premi_JKNMP.xlsx faktor_diskonto_skenario.csv js/data.js
"""
import csv
import json
import sys

import openpyxl

xlsx, csv_v, keluar = sys.argv[1:4]
wb = openpyxl.load_workbook(xlsx)


def baca_q(sheet):
    ws = wb[sheet]
    usia = [ws.cell(r, 1).value for r in range(3, 115)]
    q = [float(ws.cell(r, 4).value) for r in range(3, 115)]
    assert usia == list(range(112)) and q[-1] == 1, sheet
    return q


phk = []
ws = wb["Data PHK"]
for r in range(2, 9):
    phk.append({"tahun": int(ws.cell(r, 1).value), "d": int(ws.cell(r, 2).value),
                "L": int(ws.cell(r, 3).value), "kelompok": ws.cell(r, 5).value})
w = float(ws["M5"].value)

fd = wb["Faktor Diskonto"]
theta = float(fd["J3"].value)
r0 = float(fd["J4"].value)

with open(csv_v, newline="") as f:
    baris = list(csv.DictReader(f))
assert [int(b["t"]) for b in baris] == list(range(len(baris)))
vB = [float(b["vB"]) for b in baris]
vC = [float(b["vC"]) for b in baris]

def larik(a):
    return "[" + ", ".join(repr(x) for x in a) + "]"


isi = "\n".join([
    "var DATA_JKNMP = {",
    '  tanggalValuasi: "31 Desember 2025",',
    '  iuranKelas: { "1": 150000, "2": 100000, "3": 35000 },',
    "  wAwal: " + repr(w) + ",",
    "  thetaTilde: " + repr(theta) + ",",
    "  r0: " + repr(r0) + ",",
    "  phk: [",
    ",\n".join("    " + json.dumps(b, ensure_ascii=False) for b in phk),
    "  ],",
    "  q: {",
    "    L: " + larik(baca_q("Laki-laki")) + ",",
    "    P: " + larik(baca_q("Perempuan")),
    "  },",
    "  vB: " + larik(vB) + ",",
    "  vC: " + larik(vC),
    "};",
    "",
])

kepala = """/* Data kalkulator premi JKNMP, dibuat oleh alat/perbarui_data.py (jangan diedit manual).
   - q.L, q.P : peluang kematian TMPI 2023, usia 0 sampai 111 (sheet Laki-laki dan Perempuan)
   - phk, wAwal : data PHK 2019-2025 dan bobot masa krisis w (sheet Data PHK)
   - vB, vC : faktor diskonto CIR plug-in dan Bayesian penuh, t = 0, ..., 100
              (faktor_diskonto_skenario.csv, keluaran Bagian 13 Bayesian_CIR_bulanan.Rmd)
   - thetaTilde : median posterior theta (suku bunga tetap awal); r0 : BI Rate Desember 2025
   - iuranKelas : iuran BPJS Kesehatan PBPU/BP per bulan (kelas 3 = yang dibayar peserta) */
"""
with open(keluar, "w", encoding="utf-8") as f:
    f.write(kepala)
    f.write(isi)
print("selesai:", keluar)
