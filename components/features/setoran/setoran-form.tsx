"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  Plus,
  UploadCloud,
  CheckCircle2,
  Box,
  Package,
  CupSoda,
  Droplet,
  X,
  Loader2,
  Check,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatBerat, formatPoin, formatRupiah } from "@/lib/utils";

// Hanya tiga jenis sampah ini yang diterima bank sampah (urutan tampilan)
const JENIS_DITERIMA = ["plastik", "kardus", "minyak"];

interface JenisSampah {
  id: number;
  nama: string;
  harga_per_kg: number;
  poin_per_kg: number;
}

interface NasabahOpt {
  id: string; // kode, mis. "NSB-0010"
  nama: string;
  telepon: string;
  saldo: number;
  aktif: boolean;
}

interface TrashItem {
  key: string;
  jenisId: number;
  nama: string;
  berat: number;
  harga: number; // harga per kg
  poin: number;
}

// ikon & warna mengikuti nama jenis sampah
function jenisStyle(nama: string) {
  const n = nama.toLowerCase();
  if (n.includes("kardus")) {
    return { Icon: Box, bg: "bg-orange-500", text: "text-orange-600", soft: "bg-orange-50 text-orange-500" };
  }
  if (n.includes("minyak")) {
    return { Icon: Droplet, bg: "bg-cyan-500", text: "text-cyan-600", soft: "bg-cyan-50 text-cyan-500" };
  }
  return { Icon: CupSoda, bg: "bg-blue-500", text: "text-blue-600", soft: "bg-blue-50 text-blue-500" };
}

const urutanJenis = (nama: string) =>
  JENIS_DITERIMA.findIndex((k) => nama.toLowerCase().includes(k));

const toList = (d: unknown): any[] =>
  Array.isArray(d) ? d : ((d as { items?: any[] })?.items ?? []);

const inisial = (nama: string) =>
  nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "-";

const rupiah = (n: number) => formatRupiah(n);

const buatItem = (j: JenisSampah, berat: number, idx = 0): TrashItem => ({
  key: `${Date.now()}-${idx}`,
  jenisId: j.id,
  nama: j.nama,
  berat,
  harga: j.harga_per_kg,
  poin: Math.round(berat * j.poin_per_kg),
});

export default function TambahSetoranForm() {
  // Data master dari database
  const [jenisList, setJenisList] = useState<JenisSampah[]>([]);
  const [nasabahList, setNasabahList] = useState<NasabahOpt[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);

  // Pilihan form
  const [nasabahId, setNasabahId] = useState("");
  const [selectedJenisId, setSelectedJenisId] = useState<number | null>(null);
  const [inputWeight, setInputWeight] = useState<number>(0);
  const [items, setItems] = useState<TrashItem[]>([]);
  const [notes, setNotes] = useState("");

  // UI state
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tambahLagi, setTambahLagi] = useState(false);
  const [savedKode, setSavedKode] = useState("-");

  // Upload foto bukti timbangan
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // Ambil jenis sampah & nasabah dari backend
  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const [j, n] = await Promise.all([
          api<unknown>("/jenis-sampah"),
          api<unknown>("/nasabah?limit=100"),
        ]);
        if (batal) return;

        const jenis: JenisSampah[] = toList(j.data)
          .filter((x) => x.aktif === undefined || x.aktif === true || Number(x.aktif) === 1)
          .map((x) => ({
            id: Number(x.id),
            nama: String(x.nama),
            harga_per_kg: Number(x.harga_per_kg || 0),
            poin_per_kg: Number(x.poin_per_kg || 0),
          }))
          // hanya Plastik, Kardus, Minyak Jelantah
          .filter((x) => urutanJenis(x.nama) !== -1)
          .sort((a, b) => urutanJenis(a.nama) - urutanJenis(b.nama));

        setJenisList(jenis);
        if (jenis.length > 0) setSelectedJenisId(jenis[0].id);

        setNasabahList(
          toList(n.data).map((x) => ({
            id: String(x.kode || x.id),
            nama: String(x.nama),
            telepon: String(x.telepon || ""),
            saldo: Number(x.saldo || x.total_saldo || 0),
            aktif: x.status === "aktif" || x.status === "Aktif",
          })),
        );
      } catch (e) {
        if (!batal) setError((e as Error).message || "Gagal memuat data master");
      } finally {
        if (!batal) setLoadingMaster(false);
      }
    })();
    return () => {
      batal = true;
    };
  }, []);

  const nasabah = nasabahList.find((n) => n.id === nasabahId) ?? null;
  const jenisTerpilih = jenisList.find((j) => j.id === selectedJenisId) ?? null;

  // Ringkasan
  const totalBerat = items.reduce((a, i) => a + i.berat, 0);
  const totalPoin = items.reduce((a, i) => a + i.poin, 0);
  const estimasiSaldo = items.reduce((a, i) => a + i.berat * i.harga, 0);

  // ---------- Upload foto (tanpa batas ukuran) ----------
  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      alert("Harap unggah file gambar JPG, JPEG, atau PNG");
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileChange(e.dataTransfer.files?.[0]);
  };

  // ---------- Item sampah ----------
  const handleAddItem = () => {
    if (!jenisTerpilih || inputWeight <= 0) return;
    setItems((prev) => [...prev, buatItem(jenisTerpilih, inputWeight, prev.length)]);
    setInputWeight(0);
    setError(null);
  };

  const handleRemoveItem = (key: string) =>
    setItems((prev) => prev.filter((i) => i.key !== key));

  // ---------- Simpan ----------
  const openConfirm = (lagi: boolean) => {
    if (!nasabah) {
      setError("Pilih nasabah terlebih dahulu");
      return;
    }

    // Berat yang sudah diketik tapi belum "ditambahkan" ikut dimasukkan otomatis,
    // jadi setoran satu jenis cukup isi berat lalu Simpan.
    let finalItems = items;
    if (inputWeight > 0 && jenisTerpilih) {
      finalItems = [...items, buatItem(jenisTerpilih, inputWeight, items.length)];
    }

    if (finalItems.length === 0) {
      setError("Isi berat sampah terlebih dahulu");
      return;
    }

    setItems(finalItems);
    setInputWeight(0);
    setError(null);
    setTambahLagi(lagi);
    setShowConfirmModal(true);
  };

  const resetForm = () => {
    setItems([]);
    setInputWeight(0);
    setNotes("");
    handleRemoveImage();
  };

  const handleConfirmSubmit = async () => {
    if (!nasabah) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("nasabah_id", nasabah.id);
      formData.append("catatan", notes);
      // backend menghitung harga & poin sendiri dari tabel jenis_sampah
      formData.append(
        "items",
        JSON.stringify(items.map((i) => ({ jenis_sampah_id: i.jenisId, berat: i.berat }))),
      );
      if (imageFile) formData.append("bukti", imageFile); // nama field harus "bukti"

      // api() already targets the backend /api base path.
      const res = await api<{ kode?: string }>("/setoran", {
        method: "POST",
        body: formData,
      });

      const kode = res.data?.kode ?? "-";
      setSavedKode(kode);
      setShowConfirmModal(false);

      if (tambahLagi) {
        resetForm();
        setNotice(`Setoran ${kode} tersimpan dan masuk antrean verifikasi.`);
      } else {
        setShowSuccessModal(true);
      }
    } catch (e) {
      setShowConfirmModal(false);
      alert("Gagal menyimpan setoran: " + ((e as Error).message || "Terjadi kesalahan"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetFromSuccess = () => {
    setShowSuccessModal(false);
    resetForm();
  };

  return (
    <div className="space-y-6 pb-12 relative">
      {/* Header & Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
          <Link href="/setoran" className="hover:underline">
            Kelola Setoran
          </Link>
          <span>&gt;</span>
          <span className="font-medium text-gray-800">Tambah</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-800">Tambah Setoran</h1>
        <p className="text-sm text-gray-500 mt-1">
          Catat setoran sampah nasabah ke Bank Sampah RESIK.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Informasi Nasabah */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-gray-800">
              <User className="w-5 h-5 text-emerald-600" />
              <span>Informasi Nasabah</span>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pilih Nasabah*
              </label>
              <select
                value={nasabahId}
                onChange={(e) => {
                  setNasabahId(e.target.value);
                  setError(null);
                }}
                disabled={loadingMaster}
                className="w-full bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-emerald-600"
              >
                <option value="">
                  {loadingMaster ? "Memuat nasabah..." : "-- Pilih nasabah --"}
                </option>
                {nasabahList.map((n) => (
                  <option key={n.id} value={n.id} disabled={!n.aktif}>
                    {n.nama} - {n.id}
                    {!n.aktif ? " (nonaktif)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {nasabah && (
              <div className="bg-gray-50/80 rounded-lg p-4 flex items-center justify-between border border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center font-bold text-emerald-700">
                    {inisial(nasabah.nama)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-gray-800">{nasabah.nama}</h4>
                    <p className="text-xs text-gray-500">ID: {nasabah.id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-600">{nasabah.telepon}</p>
                  <p className="text-xs font-semibold text-emerald-600">
                    Saldo: {rupiah(nasabah.saldo)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Rincian Sampah */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-5">
            <div className="flex items-center gap-2 font-semibold text-gray-800">
              <Package className="w-5 h-5 text-emerald-600" />
              <span>Rincian Sampah</span>
            </div>

            {/* Pilih jenis sampah: Plastik, Kardus, Minyak Jelantah */}
            {loadingMaster ? (
              <p className="text-xs text-gray-400">Memuat jenis sampah...</p>
            ) : jenisList.length === 0 ? (
              <p className="text-xs text-red-500">
                Jenis sampah Plastik, Kardus, atau Minyak Jelantah belum ada di database.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-4">
                {jenisList.map((j) => {
                  const { Icon, bg, text } = jenisStyle(j.nama);
                  const active = selectedJenisId === j.id;
                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setSelectedJenisId(j.id)}
                      className={`flex flex-col items-center justify-center gap-3 rounded-xl px-4 py-5 text-sm font-semibold transition-all ${
                        active
                          ? `border-2 border-blue-500 bg-white shadow-[0_4px_14px_rgba(59,130,246,0.25)] ${text}`
                          : "border border-gray-200 bg-gray-50 text-gray-700 shadow-sm hover:bg-white hover:shadow-md"
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-lg text-white shadow-md ${bg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      {j.nama}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Input berat */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Berat (kg)*
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={inputWeight || ""}
                  onChange={(e) => setInputWeight(parseFloat(e.target.value) || 0)}
                  placeholder="0"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Harga per kg
                </label>
                <input
                  type="text"
                  disabled
                  value={jenisTerpilih ? `${rupiah(jenisTerpilih.harga_per_kg)}/kg` : "-"}
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Poin</label>
                <input
                  type="text"
                  disabled
                  value={`${Math.round(inputWeight * (jenisTerpilih?.poin_per_kg ?? 0))} pts`}
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500"
                />
              </div>
            </div>

            <p className="text-[11px] text-gray-400">
              Setoran satu jenis sampah: cukup isi berat lalu klik Simpan. Klik &quot;Tambah
              Item Sampah&quot; hanya jika nasabah menyetor lebih dari satu jenis.
            </p>

            <button
              type="button"
              onClick={handleAddItem}
              disabled={!jenisTerpilih || inputWeight <= 0}
              className="w-full py-2.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-sm font-medium flex items-center justify-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Item Sampah</span>
            </button>

            {/* Tabel item */}
            <div className="overflow-x-auto border border-gray-100 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 border-b border-gray-100">
                    <th className="py-3 px-4 uppercase font-semibold">Jenis Sampah</th>
                    <th className="py-3 px-4 uppercase font-semibold">Berat (KG)</th>
                    <th className="py-3 px-4 uppercase font-semibold">Poin</th>
                    <th className="py-3 px-4 uppercase font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-gray-400 italic">
                        Belum ada item sampah.
                      </td>
                    </tr>
                  )}
                  {items.map((item) => {
                    const { Icon, soft } = jenisStyle(item.nama);
                    return (
                      <tr key={item.key} className="text-gray-700">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded flex items-center justify-center ${soft}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span>{item.nama}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">{item.berat} kg</td>
                        <td className="py-3 px-4 text-emerald-600 font-semibold">
                          +{item.poin} pts
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.key)}
                            aria-label="Hapus item"
                            className="text-gray-400 hover:text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 3: Detail Setoran */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-gray-800">
              <Package className="w-5 h-5 text-emerald-600" />
              <span>Detail Setoran</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  ID Setoran
                </label>
                <input
                  type="text"
                  disabled
                  value="Dibuat otomatis"
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  disabled
                  value={today}
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                <input
                  type="text"
                  disabled
                  value="Verifikasi"
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600"
                />
              </div>
            </div>

            {/* Upload foto */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Foto Bukti Timbangan <span className="text-gray-400">(opsional)</span>
              </label>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/png, image/jpeg"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />

              {!imagePreview ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isDragging
                      ? "border-emerald-500 bg-emerald-50/50"
                      : "border-gray-200 bg-gray-50/50 hover:bg-gray-50"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-2">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-gray-700">
                    Pilih berkas atau tarik ke sini
                  </p>
                  <p className="text-[10px] text-gray-400 mt-1">JPG, PNG, atau JPEG</p>
                </div>
              ) : (
                <div className="relative border border-gray-200 rounded-xl p-3 bg-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-gray-200 shrink-0 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imagePreview}
                        alt="Bukti Timbangan"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-medium text-gray-800 truncate">
                        {imageFile?.name}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {imageFile ? (imageFile.size / (1024 * 1024)).toFixed(2) : "0"} MB
                      </p>
                      <span className="inline-block mt-1 text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded font-medium">
                        Siap diunggah
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="Hapus foto"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Catatan */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Catatan</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tambahkan catatan jika diperlukan..."
                className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:outline-none text-gray-700"
              />
            </div>
          </div>
        </div>

        {/* Kolom Kanan - Ringkasan */}
        <div className="space-y-6 lg:sticky lg:top-20 lg:z-20 lg:h-fit lg:self-start">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="bg-emerald-700 text-white p-4 font-semibold text-xs tracking-wider uppercase">
              Ringkasan Setoran
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-600 text-xs">
                    {nasabah ? inisial(nasabah.nama) : "-"}
                  </div>
                  <div>
                    <h5 className="font-semibold text-xs text-gray-800">
                      {nasabah?.nama ?? "Belum dipilih"}
                    </h5>
                    <p className="text-[10px] text-gray-400">ID: {nasabah?.id ?? "-"}</p>
                  </div>
                </div>
                <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded font-medium">
                  VERIFIKASI
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-gray-500">
                  <span>ID Setoran</span>
                  <span className="font-medium text-gray-800">Otomatis</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Item ({items.length} Baris)</span>
                  <span className="font-medium text-gray-800 text-right">
                    {items.length > 0
                      ? Array.from(new Set(items.map((i) => i.nama.split(" ")[0]))).join(", ")
                      : "-"}
                  </span>
                </div>
              </div>

              <hr className="border-gray-100" />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Berat</span>
                  <span className="font-bold text-gray-800">{formatBerat(totalBerat)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Poin</span>
                  <span className="font-bold text-emerald-600">
                    +{formatPoin(totalPoin)}
                  </span>
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-lg flex justify-between items-center text-sm font-semibold text-gray-800">
                <span>Estimasi Nilai Saldo</span>
                <span>{rupiah(estimasiSaldo)}</span>
              </div>

              <p className="text-[10px] text-gray-400 italic text-center">
                *Nilai saldo akan masuk setelah diverifikasi admin.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer aksi */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <Link
          href="/setoran"
          className="text-sm font-medium text-emerald-600 hover:text-emerald-700"
        >
          Batal
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => openConfirm(true)}
            className="px-4 py-2 border border-emerald-600 text-emerald-600 hover:bg-emerald-50 rounded-lg text-sm font-medium transition-colors"
          >
            Simpan & Tambah Lagi
          </button>
          <button
            type="button"
            onClick={() => openConfirm(false)}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Simpan Setoran</span>
          </button>
        </div>
      </div>

      {/* ===== MODAL 1: KONFIRMASI ===== */}
      {showConfirmModal && nasabah && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 relative">
            <div className="flex justify-center">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-gray-800">Konfirmasi Simpan Setoran</h3>
              <p className="text-xs text-gray-500">
                Pastikan data setoran sudah benar sebelum disimpan.
              </p>
            </div>

            <div className="bg-gray-50/80 rounded-xl p-4 border border-gray-100 space-y-3">
              <div className="text-xs border-b border-gray-200/60 pb-2.5">
                <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase block">
                  NASABAH
                </span>
                <span className="font-bold text-gray-800">
                  {nasabah.nama}{" "}
                  <span className="text-gray-400 font-normal">({nasabah.id})</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase block">
                    Jenis Sampah
                  </span>
                  <span className="font-medium text-gray-700">
                    {Array.from(new Set(items.map((i) => i.nama))).join(", ")}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase block">
                    Total Berat
                  </span>
                  <span className="font-medium text-gray-700">
                    {formatBerat(totalBerat)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase block">
                    Total Poin
                  </span>
                  <span className="font-bold text-emerald-600">
                    +{formatPoin(totalPoin)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase block">
                    Estimasi Saldo
                  </span>
                  <span className="font-bold text-gray-800">{rupiah(estimasiSaldo)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                className="w-full py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-80"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Ya, Simpan Setoran</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL 2: BERHASIL ===== */}
      {showSuccessModal && nasabah && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex justify-center">
              <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-gray-800">Setoran Berhasil Disimpan!</h3>
              <p className="text-xs text-gray-500 max-w-xs mx-auto">
                Setoran sampah atas nama{" "}
                <span className="font-semibold text-gray-700">{nasabah.nama}</span> telah
                tercatat dan masuk ke antrean verifikasi.
              </p>
            </div>

            <div className="space-y-2 py-1 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">
                  ID SETORAN
                </span>
                <span className="font-bold text-gray-800">{savedKode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">
                  TOTAL BERAT
                </span>
                <span className="font-medium text-gray-700">{formatBerat(totalBerat)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">
                  POIN DIPEROLEH
                </span>
                <span className="font-bold text-emerald-600">
                  +{formatPoin(totalPoin)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">
                  ESTIMASI SALDO
                </span>
                <span className="font-bold text-gray-800">{rupiah(estimasiSaldo)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Link
                href="/setoran"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center transition-colors"
              >
                Kembali ke Kelola Setoran
              </Link>
              <button
                type="button"
                onClick={handleResetFromSuccess}
                className="w-full py-2.5 border border-emerald-600 text-emerald-600 hover:bg-emerald-50 rounded-lg text-xs font-semibold transition-colors"
              >
                + Tambah Setoran Lagi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
