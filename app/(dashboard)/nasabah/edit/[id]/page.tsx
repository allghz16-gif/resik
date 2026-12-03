"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  User,
  Phone,
  Mail,
  MapPin,
  Save,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";

function isDuplicateEmailError(error: unknown) {
  if (!(error instanceof ApiError)) return false;

  const messages = [error.message, error.errors?.email].filter(
    (message): message is string => Boolean(message),
  );
  return messages.some((message) =>
    /email.*(?:sudah|telah|already).*(?:terdaftar|registered|digunakan|used|exists)|(?:terdaftar|registered).*(?:email)/i.test(
      message,
    ),
  );
}

export default function EditNasabahAdminPage() {
  const params = useParams();
  const router = useRouter();
  const idNasabah = (params.id as string) || "";

  // State form input
  const [nama, setNama] = useState("");
  const [telepon, setTelepon] = useState("");
  const [email, setEmail] = useState("");
  const [alamat, setAlamat] = useState("");
  const [status, setStatus] = useState("Aktif");

  // State ringkasan akun & loading
  const [saldo, setSaldo] = useState(0);
  const [poin, setPoin] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [showDuplicateEmailModal, setShowDuplicateEmailModal] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState("");
  const [loadError, setLoadError] = useState("");

  // 1. Ambil data nasabah (lewat api(): cookie login ikut terkirim)
  useEffect(() => {
    const fetchNasabahDetail = async () => {
      try {
        setIsLoading(true);
        setLoadError("");
        const result = await api<any>(`/nasabah/${idNasabah}`);
        const data = result.data;

        if (data) {
          setNama(data.nama || "");
          setTelepon(data.telepon || "");
          setEmail(data.email || "");
          setAlamat(data.alamat || "");
          setStatus(
            data.status === "aktif" || data.status === "Aktif" ? "Aktif" : "Tidak Aktif",
          );
          setSaldo(Number(data.saldo || data.total_saldo || 0));
          setPoin(Number(data.poin || data.total_poin || 0));
        }
      } catch (error) {
        console.error("Gagal mengambil detail nasabah untuk diedit:", error);
        setLoadError((error as Error).message || "Gagal memuat data nasabah");
      } finally {
        setIsLoading(false);
      }
    };

    if (idNasabah) {
      fetchNasabahDetail();
    }
  }, [idNasabah]);

  // 2. Simpan perubahan (PUT)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    // Konversi status agar sesuai dengan enum backend ('aktif' atau 'nonaktif')
    const formattedStatus =
      status.toLowerCase().includes("tidak") || status.toLowerCase() === "nonaktif"
        ? "nonaktif"
        : "aktif";

    try {
      await api(`/nasabah/${idNasabah}`, {
        method: "PUT",
        body: { nama, telepon, email, alamat, status: formattedStatus },
      });

      router.push(`/nasabah/detail/${idNasabah}`);
    } catch (error) {
      console.error("Terjadi kesalahan saat menyimpan:", error);
      if (isDuplicateEmailError(error)) {
        setShowDuplicateEmailModal(true);
      } else {
        alert(
          (error as Error).message ||
            "Gagal memperbarui data nasabah. Periksa kembali inputan Anda.",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Nonaktifkan nasabah (PATCH)
  const handleDeactivate = async () => {
    setIsDeactivating(true);
    setDeactivateError("");
    try {
      await api(`/nasabah/${idNasabah}/status`, {
        method: "PATCH",
        body: { status: "nonaktif" },
      });

      setStatus("Tidak Aktif");
      setShowDeactivateConfirm(false);
    } catch (error) {
      console.error("Gagal menonaktifkan:", error);
      setDeactivateError((error as Error).message || "Gagal menonaktifkan nasabah.");
    } finally {
      setIsDeactivating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-emerald-800 font-semibold text-xs gap-2">
        <Loader2 className="animate-spin h-6 w-6 text-[#064e3b]" />
        <span>Memuat data nasabah dari database...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-12 text-gray-800">
      {/* Top Header Navigation */}
      <div>
        <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-2">
          <Link href="/nasabah" className="hover:underline">
            Data Nasabah
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          <span className="font-medium text-gray-700">Edit</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/nasabah/detail/${idNasabah}`}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edit Data Nasabah</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Perbarui informasi identitas nasabah{" "}
              <span className="font-semibold text-emerald-800">{idNasabah}</span>.
            </p>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-xs text-red-700">
          {loadError}
        </div>
      )}

      {/* Alert Info Banner */}
      <div className="bg-amber-100/70 border border-amber-200/80 rounded-2xl p-4 flex items-center gap-3">
        <div className="w-6 h-6 rounded-lg bg-amber-200/80 text-amber-800 flex items-center justify-center shrink-0 text-xs font-bold">
          👤
        </div>
        <p className="text-xs font-semibold text-amber-900">
          Perubahan kontak dan alamat akan memperbarui informasi pengiriman bukti transaksi secara otomatis.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri: Form Edit */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-base font-bold text-gray-900">Informasi Diri</h3>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  NAMA LENGKAP
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-900 font-semibold focus:outline-none focus:border-[#064e3b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    NOMOR TELEPON
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      required
                      value={telepon}
                      onChange={(e) => setTelepon(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-900 font-semibold focus:outline-none focus:border-[#064e3b]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    EMAIL
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-900 font-semibold focus:outline-none focus:border-[#064e3b]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  ALAMAT LENGKAP
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                  <textarea
                    rows={3}
                    required
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-900 font-semibold focus:outline-none focus:border-[#064e3b]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-base font-bold text-gray-900">Pengaturan Akun</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  ID NASABAH
                </label>
                <input
                  type="text"
                  disabled
                  value={idNasabah}
                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  STATUS AKUN
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-gray-800 font-semibold focus:outline-none focus:border-[#064e3b]"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Tidak Aktif">Tidak Aktif</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setDeactivateError("");
                setShowDeactivateConfirm(true);
              }}
              disabled={status === "Tidak Aktif"}
              className="text-xs font-bold text-red-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
            >
              <span>✕</span>
              <span>Nonaktifkan Nasabah</span>
            </button>

            <div className="flex items-center gap-3">
              <Link
                href={`/nasabah/detail/${idNasabah}`}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition-colors"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 bg-[#064e3b] hover:bg-[#04382a] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="animate-spin w-4 h-4" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Simpan Perubahan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Kolom Kanan */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              RINGKASAN AKUN
            </h4>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Saldo Saat Ini</span>
                <span className="font-bold text-[#064e3b]">{formatRupiah(saldo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Total Poin</span>
                <span className="font-bold text-gray-900">
                  {poin.toLocaleString("id-ID")} PTS
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showDeactivateConfirm && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeactivating) {
              setShowDeactivateConfirm(false);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            aria-describedby="deactivate-description"
            className="relative w-full max-w-sm space-y-5 rounded-3xl border border-gray-100 bg-white p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowDeactivateConfirm(false)}
              disabled={isDeactivating}
              aria-label="Tutup konfirmasi"
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-100 bg-amber-50 text-amber-600">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 id="deactivate-title" className="text-base font-bold text-gray-900">
                Nonaktifkan Nasabah?
              </h2>
              <p id="deactivate-description" className="text-xs leading-relaxed text-gray-500">
                Akun <span className="font-semibold text-gray-700">{nama}</span> akan dinonaktifkan. Nasabah tidak dapat menggunakan akun sampai statusnya diaktifkan kembali.
              </p>
              {deactivateError && (
                <p role="alert" className="pt-1 text-xs font-semibold text-red-600">
                  {deactivateError}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowDeactivateConfirm(false)}
                disabled={isDeactivating}
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeactivate}
                disabled={isDeactivating}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white shadow-md shadow-red-500/20 transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                {isDeactivating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isDeactivating ? "Memproses..." : "Ya, Nonaktifkan"}
              </button>
            </div>
          </section>
        </div>
      )}

      {showDuplicateEmailModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowDuplicateEmailModal(false);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="duplicate-email-title"
            aria-describedby="duplicate-email-description"
            className="relative w-full max-w-sm rounded-3xl border border-gray-100 bg-white p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowDuplicateEmailModal(false)}
              aria-label="Tutup notifikasi"
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <Mail className="h-6 w-6" />
            </div>
            <h2 id="duplicate-email-title" className="text-base font-bold text-gray-900">
              Email Sudah Terdaftar
            </h2>
            <p
              id="duplicate-email-description"
              className="mt-2 text-xs leading-relaxed text-gray-500"
            >
              Gunakan alamat email lain untuk data nasabah ini. Email yang sudah terdaftar tidak dapat digunakan kembali.
            </p>

            <div className="mt-4 rounded-xl bg-[#faf6ea] px-4 py-3 text-left">
              <p className="text-[9px] font-bold uppercase tracking-wider text-gray-400">
                Email yang dimasukkan
              </p>
              <p className="mt-1 break-all text-xs font-semibold text-gray-800">{email}</p>
            </div>

            <button
              type="button"
              onClick={() => setShowDuplicateEmailModal(false)}
              className="mt-4 w-full rounded-xl bg-[#025E43] py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-[#014a35]"
            >
              Periksa Email
            </button>
          </section>
        </div>
      )}
    </form>
  );
}
