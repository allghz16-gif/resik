"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Printer,
  Edit3,
  ChevronRight,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Image as ImageIcon,
} from "lucide-react";

import Avatar from "@/components/ui/avatar";
import {
  ModalVerifikasi,
  ModalTolak,
} from "@/components/features/setoran/modal-setoran";
import { api } from "@/lib/api";
import { backendAssetUrl } from "@/lib/backend";
import {
  fotoNasabahUrl,
  formatBerat,
  formatPoin,
  formatRupiah,
  formatTanggal,
} from "@/lib/utils";

type Item = {
  id: number;
  jenis: string;
  berat: number | string;
  harga_per_kg: number | string;
  poin_per_kg: number;
  subtotal: number | string;
  poin: number;
};

type Detail = {
  id: number;
  kode: string;
  status: "verifikasi" | "berhasil" | "ditolak";
  total_berat: number | string;
  total_nilai: number | string;
  total_poin: number;
  created_at: string;
  diverifikasi_at: string | null;
  bukti_timbangan: string | null;
  catatan: string | null;
  alasan_tolak: string | null;
  nasabah_id: number;
  nasabah: string;
  nasabah_kode: string;
  nasabah_foto: string | null;
  nasabah_telepon: string;
  items: Item[];
};

export default function DetailSetoranPage() {
  const params = useParams();
  const router = useRouter();
  
  // Ambil hanya angka murni dari parameter URL (misal: "STR-0001" atau "1" menjadi "1")
  const rawId = params.id as string;
  const idParam = rawId ? rawId.replace(/[^0-9]/g, "") : "";

  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isVerifikasiOpen, setIsVerifikasiOpen] = useState(false);
  const [isTolakOpen, setIsTolakOpen] = useState(false);

  const load = useCallback(async () => {
    if (!idParam) return;
    try {
      const res = await api<Detail>(`/setoran/${idParam}`);
      setData(res.data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [idParam]);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerifikasiSuccess = async () => {
    setError("");
    try {
      await api(`/setoran/${idParam}/setujui`, { method: "PATCH" });
      router.refresh(); 
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
    setIsVerifikasiOpen(false);
  };

  const handleTolakSuccess = async (alasan: string) => {
    setError("");
    try {
      await api(`/setoran/${idParam}/tolak`, {
        method: "PATCH",
        body: { alasan },
      });
      router.refresh(); 
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
    setIsTolakOpen(false);
  };

  if (loading) {
    return <p className="p-6 text-sm text-gray-500">Memuat data...</p>;
  }
  if (!data) {
    return (
      <div className="p-6 space-y-2">
        <p className="text-sm text-red-600">{error || "Setoran tidak ditemukan"}</p>
        <Link href="/setoran" className="text-sm text-emerald-800 underline">
          Kembali
        </Link>
      </div>
    );
  }

  const idSetoran = data.kode;
  const statusSetoran = data.status.toUpperCase() as
    | "VERIFIKASI"
    | "BERHASIL"
    | "DITOLAK";
  const alasanPenolakan = data.alasan_tolak ?? "";

  return (
    <div className="space-y-6 pb-12 text-gray-800">
      {/* BREADCRUMB & HEADER ACTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-2">
            <Link href="/setoran" className="hover:underline">
              Kelola Setoran
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <span className="font-medium text-gray-700">Detail</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/setoran"
              className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900">
                  {idSetoran}
                </h1>
                {statusSetoran === "VERIFIKASI" && (
                  <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                    VERIFIKASI
                  </span>
                )}
                {statusSetoran === "BERHASIL" && (
                  <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                    BERHASIL
                  </span>
                )}
                {statusSetoran === "DITOLAK" && (
                  <span className="bg-red-100 text-red-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                    DITOLAK
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Dibuat - {formatTanggal(data.created_at, true)}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-xl text-xs font-semibold text-gray-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4 text-gray-600" />
            <span>Cetak Bukti</span>
          </button>

          {statusSetoran === "VERIFIKASI" && (
            <>
              <Link
                href={`/setoran/edit/${data.id}`}
                className="px-3.5 py-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-xl text-xs font-semibold text-gray-700 flex items-center gap-1.5 shadow-sm"
              >
                <Edit3 className="w-4 h-4 text-gray-600" />
                <span>Edit</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsTolakOpen(true)}
                className="px-3.5 py-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Tolak
              </button>

              <button
                type="button"
                onClick={() => setIsVerifikasiOpen(true)}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span>Verifikasi Setoran</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {statusSetoran === "DITOLAK" && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-900 space-y-1">
          <h4 className="font-bold text-red-700">Setoran Ini Telah Ditolak</h4>
          <p className="text-gray-700">
            <span className="font-semibold">Alasan Penolakan:</span>{" "}
            {alasanPenolakan || "-"}
          </p>
        </div>
      )}

      {/* GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KOLOM KIRI */}
        <div className="lg:col-span-2 space-y-6">
          {/* INFORMASI NASABAH */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">
              Informasi Nasabah
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar
                  name={data.nasabah}
                  src={fotoNasabahUrl(data.nasabah_foto)}
                  size={56}
                />
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    NAMA LENGKAP
                  </span>
                  <h4 className="text-base font-bold text-gray-900">
                    {data.nasabah}
                  </h4>
                  <div className="mt-1 space-y-0.5 text-xs text-gray-500">
                    <p>
                      <span className="font-medium text-gray-400">
                        NOMOR TELEPON:
                      </span>{" "}
                      {data.nasabah_telepon}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:items-end justify-between space-y-2">
                <Link
                  href={`/nasabah/detail/${data.nasabah_id}`}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-semibold self-start sm:self-auto transition-colors"
                >
                  Lihat Profil
                </Link>
                <div className="text-xs text-gray-500 sm:text-right">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    ID NASABAH
                  </p>
                  <p className="font-bold text-emerald-700">
                    {data.nasabah_kode}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RINCIAN SAMPAH */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">Rincian Sampah</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase text-[10px]">
                    <th className="pb-3">JENIS SAMPAH</th>
                    <th className="pb-3 text-center">BERAT</th>
                    <th className="pb-3 text-center">HARGA/KG</th>
                    <th className="pb-3 text-right">POIN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 text-center text-gray-400 italic"
                      >
                        Data rincian sampah belum tersedia.
                      </td>
                    </tr>
                  )}
                  {data.items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-3 font-semibold text-gray-900">
                        {i.jenis}
                      </td>
                      <td className="py-3 text-center font-semibold text-gray-800">
                        {formatBerat(i.berat)}
                      </td>
                      <td className="py-3 text-center text-gray-500">
                        {formatRupiah(i.harga_per_kg)}
                      </td>
                      <td className="py-3 text-right font-bold text-emerald-700">
                        {formatPoin(i.poin)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs font-bold bg-gray-50/50 p-3 rounded-xl">
              <span className="text-gray-500 uppercase text-[10px]">
                TOTAL BERAT:{" "}
                <span className="text-gray-900 text-xs ml-1">
                  {formatBerat(data.total_berat)}
                </span>
              </span>
              <span className="text-gray-500 uppercase text-[10px]">
                TOTAL POIN:{" "}
                <span className="text-emerald-700 text-sm ml-1">
                  {formatPoin(data.total_poin).toUpperCase()}
                </span>
              </span>
            </div>
          </div>

          {/* BUKTI TIMBANGAN & CATATAN PETUGAS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Foto Bukti Timbangan
              </h3>
              <div className="h-44 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex flex-col items-center justify-center text-gray-300">
                {data.bukti_timbangan ? (
                  <a
                    href={backendAssetUrl(data.bukti_timbangan) ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="block h-full w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={backendAssetUrl(data.bukti_timbangan) ?? ""}
                      alt="Bukti timbangan"
                      className="h-full w-full object-cover"
                    />
                  </a>
                ) : (
                  <>
                    <ImageIcon size={32} className="mb-2" />
                    <span className="text-xs">Tidak ada foto</span>
                  </>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-3 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900 mb-3">
                  Catatan Petugas
                </h3>
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 text-xs italic text-gray-400 leading-relaxed text-center">
                  {data.catatan || "- Tidak ada catatan -"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN */}
        <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          {/* RINGKASAN SETORAN */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              RINGKASAN SETORAN
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Total Berat</span>
                <span className="font-bold text-gray-900">
                  {formatBerat(data.total_berat)}
                </span>
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Total Poin</span>
                <span className="text-base font-extrabold text-emerald-700">
                  {formatPoin(data.total_poin)}
                </span>
              </div>
              <div className="flex justify-between text-gray-600 pt-2 border-t border-gray-50">
                <span>Estimasi Nilai Saldo</span>
                <span className="font-bold text-gray-900">
                  {formatRupiah(data.total_nilai)}
                </span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tanggal Setoran</span>
                <span className="font-medium text-gray-900">
                  {formatTanggal(data.created_at, true)}
                </span>
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Petugas Lapangan</span>
                <span className="font-medium text-gray-900 flex items-center gap-1.5">
                  -
                </span>
              </div>
            </div>
          </div>

          {/* RIWAYAT STATUS */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Riwayat Status
            </h3>
            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-100">
              <div className="relative">
                <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center text-white ring-4 ring-white">
                  <CheckCircle2 className="w-3 h-3" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900">
                    Setoran Dibuat
                  </p>
                  <p className="text-[10px] text-gray-400">
                    {formatTanggal(data.created_at, true)}
                  </p>
                </div>
              </div>

              <div className="relative">
                <div
                  className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ${statusSetoran === "VERIFIKASI" ? "bg-amber-500 ring-4 ring-amber-100" : "bg-emerald-600 ring-4 ring-white"} flex items-center justify-center text-white`}
                >
                  <Clock className="w-3 h-3" />
                </div>
                <div>
                  <p className={`text-xs font-bold ${statusSetoran === "VERIFIKASI" ? "text-gray-900" : "text-gray-500"}`}>
                    {statusSetoran === "VERIFIKASI"
                      ? "Menunggu Verifikasi"
                      : "Verifikasi Selesai"}
                  </p>
                  <p className={`text-[10px] italic ${statusSetoran === "VERIFIKASI" ? "text-amber-600" : "text-gray-400"}`}>
                    {statusSetoran === "VERIFIKASI"
                      ? "Sedang dalam antrian admin"
                      : `Diproses ${formatTanggal(data.diverifikasi_at, true)}`}
                  </p>
                </div>
              </div>

              <div className="relative">
                <div
                  className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ${statusSetoran === "BERHASIL" ? "bg-emerald-600 ring-4 ring-white" : statusSetoran === "DITOLAK" ? "bg-red-600 ring-4 ring-white" : "bg-gray-200"} flex items-center justify-center text-white`}
                >
                  {statusSetoran === "DITOLAK" ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                </div>
                <div>
                  <p
                    className={`text-xs font-bold ${statusSetoran === "BERHASIL" ? "text-emerald-700" : statusSetoran === "DITOLAK" ? "text-red-700" : "text-gray-400"}`}
                  >
                    {statusSetoran === "DITOLAK" ? "Ditolak" : "Berhasil"}
                  </p>
                  <p className={`text-[10px] ${statusSetoran === "DITOLAK" ? "text-red-500" : "text-gray-400"}`}>
                    {statusSetoran === "BERHASIL"
                      ? "Setoran telah diverifikasi"
                      : statusSetoran === "DITOLAK"
                        ? alasanPenolakan || "Setoran ditolak oleh admin"
                        : "Belum selesai"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* WARNING INFO */}
          {statusSetoran === "VERIFIKASI" && (
            <div className="bg-amber-50/70 border border-amber-200/60 rounded-2xl p-4 text-xs space-y-1 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-amber-900">
                  Verifikasi Diperlukan
                </h4>
                <p className="text-amber-800 text-[11px] leading-relaxed mt-0.5">
                  Harap pastikan semua rincian sampah dan berat telah sesuai
                  dengan bukti foto sebelum menyetujui setoran ini.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL DIALOGS */}
      <ModalVerifikasi
        isOpen={isVerifikasiOpen}
        onClose={() => setIsVerifikasiOpen(false)}
        onConfirm={handleVerifikasiSuccess}
        idSetoran={idSetoran}
        totalBerat={formatBerat(data.total_berat)}
        totalPoin={Number(data.total_poin)}
      />

      <ModalTolak
        isOpen={isTolakOpen}
        onClose={() => setIsTolakOpen(false)}
        onConfirm={handleTolakSuccess}
        idSetoran={idSetoran}
      />
    </div>
  );
}
