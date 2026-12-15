"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, Check, FileCheck2, X } from "lucide-react";
import { fotoNasabahUrl } from "@/lib/utils";
import type { NasabahCreated } from "@/services/nasabah-api.service";

type Status = "aktif" | "nonaktif";

const formatTanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

const formatPhone = (telepon: string) => `+62 ${telepon.replace(/^0/, "")}`;

function initials(nama: string) {
  return nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function StatusBadge({ status }: { status: Status }) {
  const aktif = status === "aktif";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[9px] font-bold uppercase ${
        aktif ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
      }`}
    >
      <span className={`h-1 w-1 rounded-full ${aktif ? "bg-green-600" : "bg-red-500"}`} />
      {status}
    </span>
  );
}

// onClose kosong = modal tidak bisa ditutup lewat tombol X, Esc, atau klik di luar
function ModalShell({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative w-full max-w-sm rounded-3xl border border-gray-100 bg-white p-6 shadow-2xl"
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400">{label}</span>
      <span className="text-right text-[11px] font-semibold text-gray-800">{children}</span>
    </div>
  );
}

/* ===================== 1. Konfirmasi simpan ===================== */

export function ConfirmSaveModal({
  nama,
  nik,
  telepon,
  alamat,
  status,
  saving,
  onCancel,
  onConfirm,
}: {
  nama: string;
  nik: string;
  telepon: string; // sudah dalam format lokal tanpa 0, mis. "812xxxx"
  alamat: string;
  status: Status;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalShell labelledBy="confirm-title" onClose={saving ? undefined : onCancel}>
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f4ecd8] text-[#025E43]">
          <FileCheck2 className="h-5 w-5" />
        </div>
        <h2 id="confirm-title" className="text-base font-bold text-gray-900">
          Simpan Data Nasabah?
        </h2>
        <p className="mt-2 px-1 text-xs leading-relaxed text-gray-500">
          Pastikan data yang kamu masukkan sudah benar. Data nasabah akan langsung tersimpan dan akunnya{" "}
          {status === "aktif" ? "aktif" : "berstatus nonaktif"}.
        </p>
      </div>

      <div className="mt-4 divide-y divide-[#eadfc2] rounded-xl bg-[#faf6ea] px-4 py-2">
        <Row label="Nama Lengkap">{nama}</Row>
        <Row label="NIK">{nik}</Row>
        <Row label="ID Nasabah">
          <span className="text-[#025E43]">Dibuat otomatis</span>
        </Row>
        <Row label="Nomor Telepon">+62 {telepon}</Row>
        <Row label="Alamat">{alamat}</Row>
        <Row label="Saldo Awal">Rp 0</Row>
        <Row label="Status">
          <StatusBadge status={status} />
        </Row>
      </div>

      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="mx-auto mt-3 block text-[11px] font-semibold text-[#025E43] hover:underline disabled:opacity-50"
      >
        Periksa kembali data
      </button>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-xl border border-[#025E43] bg-white py-2.5 text-xs font-bold text-[#025E43] transition-colors hover:bg-green-50 disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={saving}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#025E43] py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-[#014a35] disabled:opacity-70"
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? "Menyimpan..." : "Ya, Simpan"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ===================== 2. Berhasil ===================== */

export function SuccessSaveModal({
  nasabah,
  onAddAnother,
}: {
  nasabah: NasabahCreated;
  onAddAnother: () => void;
}) {
  return (
    <ModalShell labelledBy="success-title">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-600">
            <Check className="h-5 w-5" />
          </span>
        </div>
        <h2 id="success-title" className="text-base font-bold text-gray-900">
          Nasabah Berhasil Ditambahkan!
        </h2>
        <p className="mt-2 px-1 text-xs leading-relaxed text-gray-500">
          Data nasabah baru telah tersimpan
          {nasabah.status === "aktif" ? " dan akun Bank Sampah RESIK sudah aktif." : "."}
        </p>
      </div>

      <div className="mt-4 rounded-xl bg-[#faf6ea] px-4 py-3">
        <div className="flex items-center gap-3 border-b border-[#eadfc2] pb-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#025E43] text-xs font-bold text-white">
            {fotoNasabahUrl(nasabah.foto_url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoNasabahUrl(nasabah.foto_url) ?? ""} alt="" className="h-full w-full object-cover" />
            ) : (
              initials(nasabah.nama)
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-gray-900">{nasabah.nama}</p>
            <p className="text-[10px] font-bold text-[#025E43]">{nasabah.kode}</p>
          </div>
        </div>
        <div className="divide-y divide-[#eadfc2]">
          <Row label="Nomor Telepon">{formatPhone(nasabah.telepon)}</Row>
          <Row label="Saldo Awal">Rp {Number(nasabah.saldo).toLocaleString("id-ID")}</Row>
          <Row label="Tanggal Bergabung">{formatTanggal(nasabah.created_at)}</Row>
          <Row label="Status">
            <StatusBadge status={nasabah.status} />
          </Row>
        </div>
      </div>

      <Link
        href={`/nasabah/detail/${nasabah.id}`}
        className="mt-4 block rounded-xl bg-[#025E43] py-2.5 text-center text-xs font-bold text-white shadow-md transition-colors hover:bg-[#014a35]"
      >
        Lihat Detail Nasabah
      </Link>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onAddAnother}
          className="rounded-xl border border-[#025E43] bg-white py-2.5 text-xs font-bold text-[#025E43] transition-colors hover:bg-green-50"
        >
          Tambah Nasabah Lagi
        </button>
        <Link
          href="/nasabah"
          className="flex items-center justify-center rounded-xl py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          Kembali ke Daftar
        </Link>
      </div>
    </ModalShell>
  );
}

/* ===================== 3. Gagal ===================== */

export function FailedSaveModal({
  reasons,
  code,
  onRetry,
  onClose,
}: {
  reasons: string[];
  code: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell labelledBy="failed-title" onClose={onClose}>
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600">
            <AlertCircle className="h-5 w-5" />
          </span>
        </div>
        <h2 id="failed-title" className="text-base font-bold text-gray-900">
          Gagal Menyimpan Data
        </h2>
        <p className="mt-2 px-1 text-xs leading-relaxed text-gray-500">
          Data nasabah belum berhasil disimpan. Silakan periksa kembali informasi yang kamu isi lalu coba lagi.
        </p>
      </div>

      <div className="mt-4 rounded-lg border-l-4 border-red-500 bg-red-50 px-3.5 py-3">
        <p className="text-[9px] font-bold uppercase tracking-wider text-red-600">Penyebab</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-gray-700">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-2 border-t border-red-100 pt-2 text-[9px] text-gray-400">Kode: {code}</p>
      </div>

      <p className="mt-3 text-center text-[11px] text-gray-500">
        Masalah berlanjut? <span className="font-semibold text-[#025E43]">Hubungi tim dukungan RESIK.</span>
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-4 w-full rounded-xl bg-[#025E43] py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-[#014a35]"
      >
        Periksa &amp; Coba Lagi
      </button>
      <button
        type="button"
        onClick={onClose}
        className="mt-1 w-full rounded-xl py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
      >
        Tutup
      </button>
    </ModalShell>
  );
}
