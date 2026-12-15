"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Users,
  PackageCheck,
  Download,
  ArrowRight,
  Scale,
  Coins,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  UserCheck,
  UserPlus,
  UserX,
  PieChart as PieIcon,
  X,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Calendar,
} from "lucide-react";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { api } from "@/lib/api";
import { API_BASE } from "@/lib/backend";
import { dashboardService } from "@/services/dashboard.service";
import { formatNumberID, formatRupiah } from "@/lib/utils";
import Avatar from "@/components/ui/avatar";
import { useCurrentUser } from "@/hooks/use-current-user";

type TabLaporan = "overview" | "setoran" | "saldo" | "nasabah";

type SetoranLaporanRow = {
  id: number;
  status: string;
  total_berat: number | string;
  total_nilai: number | string;
  total_poin: number | string;
  created_at: string;
  jenis: string | null;
};

type SetoranLaporanPage = {
  items: SetoranLaporanRow[];
  total: number;
};

const BULAN_LAPORAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const WARNA_JENIS = ["#025E43", "#3B82F6", "#F97316", "#8B5CF6", "#14B8A6"];

function parseReportNumber(value: number | string, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Data ${label} tidak valid.`);
  }
  return parsed;
}

function getSetoranYearMonth(value: string) {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (!match) throw new Error("Tanggal setoran tidak valid.");
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) throw new Error("Tanggal setoran tidak valid.");
  return { year, month };
}

async function getAllSetoranLaporan() {
  const limit = 100;
  const firstPage = await api<SetoranLaporanPage>(`/setoran?page=1&limit=${limit}`);
  const total = Number(firstPage.data.total);
  if (!Array.isArray(firstPage.data.items) || !Number.isInteger(total) || total < 0) {
    throw new Error("Respons data setoran tidak valid.");
  }

  const items = [...firstPage.data.items];
  for (let page = 2; items.length < total; page += 1) {
    const result = await api<SetoranLaporanPage>(
      `/setoran?page=${page}&limit=${limit}`,
    );
    if (!Array.isArray(result.data.items) || result.data.items.length === 0) {
      throw new Error("Data setoran tidak lengkap. Silakan muat ulang laporan.");
    }
    items.push(...result.data.items);
  }

  if (items.length !== total) {
    throw new Error("Jumlah data setoran berubah saat laporan dimuat. Silakan coba lagi.");
  }
  return items;
}

function summarizeSetoran(rows: SetoranLaporanRow[], year: number) {
  const berhasil = rows.filter((row) => row.status.toLowerCase() === "berhasil");
  let totalBerat = 0;
  let totalPoin = 0;
  let nilaiSetoranBerhasil = 0;
  const transaksiPerJenis = new Map<string, number>();
  const beratPerBulan = Array<number>(12).fill(0);
  const nilaiPerBulan = Array<number>(12).fill(0);

  for (const row of berhasil) {
    const berat = parseReportNumber(row.total_berat, "berat setoran");
    const poin = parseReportNumber(row.total_poin, "poin setoran");
    const nilai = parseReportNumber(row.total_nilai, "nilai setoran");
    const { year: tahunSetoran, month } = getSetoranYearMonth(row.created_at);

    totalBerat += berat;
    totalPoin += poin;
    nilaiSetoranBerhasil += nilai;
    const jenis = row.jenis?.trim() || "Tidak diketahui";
    transaksiPerJenis.set(jenis, (transaksiPerJenis.get(jenis) ?? 0) + 1);
    if (tahunSetoran === year) {
      beratPerBulan[month] += berat;
      nilaiPerBulan[month] += nilai;
    }
  }

  return {
    total: rows.length,
    jumlahBerhasil: berhasil.length,
    totalBerat,
    totalPoin,
    rataRataBerat: berhasil.length === 0 ? 0 : totalBerat / berhasil.length,
    nilaiSetoranBerhasil,
    komposisi: [...transaksiPerJenis.entries()].map(([name, value], index) => ({
      name,
      value,
      color: WARNA_JENIS[index % WARNA_JENIS.length],
    })),
    trenBerat: BULAN_LAPORAN.map((name, month) => ({
      name,
      val: beratPerBulan[month],
    })),
    trenNilai: BULAN_LAPORAN.map((name, month) => ({
      name,
      masuk: nilaiPerBulan[month],
    })),
  };
}

const parseCsv = (value: string) => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    const next = value[index + 1];
    if (character === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if (character === "\n" && !quoted) {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (cell || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>\"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  })[character] || character);

interface EksporItem {
  id: string;
  namaFile: string;
  tipeLaporan: string;
  dibuatOleh: string;
  avatar: string | null;
  tanggal: string;
  status: "SELESAI" | "PROSES" | "GAGAL";
  format: "pdf" | "csv";
  periode: string;
}

const EXPORT_HISTORY_KEY = "resik:laporan:riwayat-ekspor:v1";
const EXPORT_HISTORY_EVENT = "resik:laporan:riwayat-ekspor";
const MAX_EXPORT_HISTORY = 20;
const SERVER_HISTORY_SNAPSHOT = "__server_history_snapshot__";
const UNAVAILABLE_HISTORY_SNAPSHOT = "__history_storage_unavailable__";

function isEksporItem(value: unknown): value is EksporItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.namaFile === "string" &&
    typeof item.tipeLaporan === "string" &&
    typeof item.dibuatOleh === "string" &&
    (typeof item.avatar === "string" || item.avatar === null) &&
    typeof item.tanggal === "string" &&
    item.status === "SELESAI" &&
    (item.format === "pdf" || item.format === "csv") &&
    typeof item.periode === "string"
  );
}

function getExportHistorySnapshot() {
  try {
    return window.localStorage.getItem(EXPORT_HISTORY_KEY) ?? "[]";
  } catch {
    return UNAVAILABLE_HISTORY_SNAPSHOT;
  }
}

function subscribeToExportHistory(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EXPORT_HISTORY_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EXPORT_HISTORY_EVENT, onChange);
  };
}

function parseExportHistory(snapshot: string) {
  if (snapshot === SERVER_HISTORY_SNAPSHOT) {
    return { items: [] as EksporItem[], loading: true, error: "" };
  }
  if (snapshot === UNAVAILABLE_HISTORY_SNAPSHOT) {
    return {
      items: [] as EksporItem[],
      loading: false,
      error: "Riwayat ekspor tidak dapat diakses di penyimpanan browser.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)) throw new Error("Format riwayat ekspor tidak valid.");
    const items = parsed.filter(isEksporItem).slice(0, MAX_EXPORT_HISTORY);
    return {
      items,
      loading: false,
      error:
        items.length === parsed.length
          ? ""
          : "Sebagian riwayat ekspor tersimpan dengan format yang tidak valid.",
    };
  } catch {
    return {
      items: [] as EksporItem[],
      loading: false,
      error: "Riwayat ekspor sebelumnya tidak dapat dibaca dari browser.",
    };
  }
}

function saveExportHistory(item: EksporItem) {
  const history = parseExportHistory(getExportHistorySnapshot());
  if (history.error) throw new Error(history.error);
  const updated = [item, ...history.items].slice(0, MAX_EXPORT_HISTORY);
  window.localStorage.setItem(EXPORT_HISTORY_KEY, JSON.stringify(updated));
  window.dispatchEvent(new Event(EXPORT_HISTORY_EVENT));
}

export default function LaporanPage() {
  const [activeTab, setActiveTab] = useState<TabLaporan>("overview");

  return (
    <div className="w-full space-y-6">
      {/* Sub-Navigasi Tab Laporan */}
      <div className="flex items-center justify-between border-b border-gray-200/80 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("overview")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "overview"
                ? "bg-[#025E43] text-white shadow-xs"
                : "bg-white/80 text-gray-600 hover:bg-white"
            }`}
          >
            Ringkasan
          </button>
          <button
            onClick={() => setActiveTab("setoran")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "setoran"
                ? "bg-[#025E43] text-white shadow-xs"
                : "bg-white/80 text-gray-600 hover:bg-white"
            }`}
          >
            Laporan Setoran
          </button>
          <button
            onClick={() => setActiveTab("saldo")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "saldo"
                ? "bg-[#025E43] text-white shadow-xs"
                : "bg-white/80 text-gray-600 hover:bg-white"
            }`}
          >
            Laporan Saldo
          </button>
          <button
            onClick={() => setActiveTab("nasabah")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "nasabah"
                ? "bg-[#025E43] text-white shadow-xs"
                : "bg-white/80 text-gray-600 hover:bg-white"
            }`}
          >
            Laporan Nasabah
          </button>
        </div>
      </div>

      {/* RENDER KONTEN TAB */}
      {activeTab === "overview" && <OverviewTab setActiveTab={setActiveTab} />}
      {activeTab === "setoran" && <SetoranTab />}
      {activeTab === "saldo" && <SaldoTab />}
      {activeTab === "nasabah" && <NasabahTab />}
    </div>
  );
}

/* ========================================================= */
/* 1. RINGKASAN LAPORAN (OVERVIEW TAB) */
/* ========================================================= */
function OverviewTab({
  setActiveTab,
}: {
  setActiveTab: (tab: TabLaporan) => void;
}) {
  // State Modal
  const [isEksporModalOpen, setIsEksporModalOpen] = useState(false);
  const [isRiwayatModalOpen, setIsRiwayatModalOpen] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const user = useCurrentUser();
  const historySnapshot = useSyncExternalStore(
    subscribeToExportHistory,
    getExportHistorySnapshot,
    () => SERVER_HISTORY_SNAPSHOT,
  );
  const historyState = useMemo(
    () => parseExportHistory(historySnapshot),
    [historySnapshot],
  );
  const riwayatList = historyState.items;

  const recordExport = (format: "csv" | "pdf", periode: string, today: Date) => {
    const createdAt = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const item: EksporItem = {
      id: `${createdAt.toISOString()}-${format}`,
      namaFile: `laporan-setoran-${date}.${format}`,
      tipeLaporan: "Laporan Setoran",
      dibuatOleh: user?.nama || "Admin",
      avatar: user?.foto ?? null,
      tanggal: createdAt.toLocaleString("id-ID"),
      status: "SELESAI",
      format,
      periode,
    };
    try {
      saveExportHistory(item);
      return "";
    } catch (error) {
      return error instanceof Error
        ? `Laporan berhasil dibuat, tetapi riwayat tidak tersimpan: ${error.message}`
        : "Laporan berhasil dibuat, tetapi riwayat tidak tersimpan di browser.";
    }
  };

  const handleReexport = (item: EksporItem) => {
    void handleProsesEkspor(item.format, item.periode);
  };

  const handleProsesEkspor = async (format: "csv" | "pdf", periode: string) => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const formatDate = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

    const params = new URLSearchParams();
    if (periode === "Bulan Ini") {
      params.set("dari", formatDate(start));
      params.set("sampai", formatDate(end));
    } else if (periode === "Bulan Lalu") {
      const previousStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const previousEnd = new Date(today.getFullYear(), today.getMonth(), 0);
      params.set("dari", formatDate(previousStart));
      params.set("sampai", formatDate(previousEnd));
    } else if (periode === "Triwulan") {
      const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3;
      params.set("dari", formatDate(new Date(today.getFullYear(), quarterStartMonth, 1)));
      params.set("sampai", formatDate(new Date(today.getFullYear(), quarterStartMonth + 3, 0)));
    } else if (periode === "Tahun Ini") {
      params.set("dari", `${today.getFullYear()}-01-01`);
      params.set("sampai", `${today.getFullYear()}-12-31`);
    }

    try {
      const response = await fetch(`${API_BASE}/laporan/export?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || "Gagal mengekspor laporan.");
      }

      if (format === "pdf") {
        const rows = parseCsv(await response.text()).filter((row) => row.length > 1);
        const [headers, ...data] = rows;
        const table = `<table><thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead><tbody>${data.map((row) => `<tr>${headers.map((_, index) => `<td>${escapeHtml(row[index] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
        const printWindow = window.open("", "_blank");
        if (!printWindow) throw new Error("Izinkan pop-up browser untuk mencetak PDF.");
        printWindow.document.write(`<html><head><title>Laporan Setoran</title><style>body{font-family:Arial,sans-serif;padding:24px}h1{font-size:20px}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #ccc;padding:7px;text-align:left}th{background:#eee}</style></head><body><h1>Laporan Setoran</h1>${table}</body></html>`);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        const historyError = recordExport(format, periode, today);
        setExportMessage(historyError || "Dialog cetak PDF dibuka.");
        setIsEksporModalOpen(false);
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laporan-setoran-${formatDate(today)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      const historyError = recordExport("csv", periode, today);
      setExportMessage(historyError || "Laporan berhasil diekspor.");
      setIsEksporModalOpen(false);
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : "Gagal mengekspor laporan.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Overview */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Laporan</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Ringkasan Laporan — Akses laporan operasional Bank Sampah RESIK.
          </p>
        </div>
        <button
          onClick={() => setIsEksporModalOpen(true)}
          className="bg-[#025E43] hover:bg-[#024a35] text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor Semua Laporan</span>
        </button>
      </div>

      {(exportMessage || historyState.error) && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
        >
          {exportMessage || historyState.error}
        </p>
      )}

      {/* Grid Card 3 Laporan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#F6ECDB] p-6 rounded-2xl border border-[#E8DABF] flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100/80 text-teal-700 flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Laporan Setoran</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Laporan detail mengenai setoran sampah, berat, dan jenis sampah
              yang terkumpul secara periodik.
            </p>
          </div>
          <div className="pt-4 border-t border-[#E0D0B3] space-y-3">
            <div className="flex justify-between text-[11px] text-gray-500 font-medium">
              <span>Update Terakhir:</span>
              <span className="text-gray-800 font-semibold">-</span>
            </div>
            <button
              onClick={() => setActiveTab("setoran")}
              className="w-full bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Lihat Laporan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-[#F6ECDB] p-6 rounded-2xl border border-[#E8DABF] flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100/80 text-blue-700 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Laporan Saldo</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Laporan mengenai saldo nasabah, perubahan saldo, dan distribusi
              nilai ekonomi sampah kepada warga.
            </p>
          </div>
          <div className="pt-4 border-t border-[#E0D0B3] space-y-3">
            <div className="flex justify-between text-[11px] text-gray-500 font-medium">
              <span>Update Terakhir:</span>
              <span className="text-gray-800 font-semibold">-</span>
            </div>
            <button
              onClick={() => setActiveTab("saldo")}
              className="w-full bg-blue-50/80 hover:bg-blue-100 text-blue-800 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Lihat Laporan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-[#F6ECDB] p-6 rounded-2xl border border-[#E8DABF] flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100/80 text-purple-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Laporan Nasabah</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Laporan pertumbuhan nasabah, keaktifan, dan demografi wilayah
              nasabah terdaftar.
            </p>
          </div>
          <div className="pt-4 border-t border-[#E0D0B3] space-y-3">
            <div className="flex justify-between text-[11px] text-gray-500 font-medium">
              <span>Update Terakhir:</span>
              <span className="text-gray-800 font-semibold">-</span>
            </div>
            <button
              onClick={() => setActiveTab("nasabah")}
              className="w-full bg-purple-50/80 hover:bg-purple-100 text-purple-800 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Lihat Laporan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabel Riwayat Ekspor Terbaru */}
      <div className="bg-[#F6ECDB] rounded-2xl border border-[#E8DABF] overflow-hidden">
        <div className="p-5 border-b border-[#E0D0B3] flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-gray-900">
              Riwayat Ekspor Terbaru
            </h3>
            <p className="mt-1 text-[10px] text-gray-500">
              Tersimpan di browser ini, maksimal 20 ekspor terakhir.
            </p>
          </div>
          {riwayatList.length > 0 && (
            <button
              onClick={() => setIsRiwayatModalOpen(true)}
              className="text-emerald-800 hover:underline text-xs font-bold cursor-pointer"
            >
              Lihat Semua Riwayat
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E0D0B3] text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-5">Nama File</th>
                <th className="py-3 px-5">Tipe Laporan</th>
                <th className="py-3 px-5">Dibuat Oleh</th>
                <th className="py-3 px-5">Tanggal</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0D0B3]/60 font-medium">
              {riwayatList.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-gray-500 italic"
                  >
                    {historyState.loading
                      ? "Memuat riwayat ekspor..."
                      : "Belum ada riwayat ekspor laporan."}
                  </td>
                </tr>
              ) : (
                riwayatList.slice(0, 2).map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-black/5 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-bold text-gray-900">
                      {item.namaFile}
                    </td>
                    <td className="py-3.5 px-5 text-gray-600">
                      {item.tipeLaporan}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <Avatar name={item.dibuatOleh} src={item.avatar} size={20} />
                        <span>{item.dibuatOleh}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-gray-600">{item.tanggal}</td>
                    <td className="py-3.5 px-5">
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => handleReexport(item)}
                        title="Ekspor ulang"
                        className="p-1.5 text-gray-600 hover:text-emerald-800 hover:bg-emerald-100/50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: EKSPOR SEMUA LAPORAN */}
      {isEksporModalOpen && (
        <ModalEksporSemua
          onClose={() => setIsEksporModalOpen(false)}
          onEkspor={handleProsesEkspor}
        />
      )}

      {/* MODAL 2: LIHAT SEMUA RIWAYAT */}
      {isRiwayatModalOpen && (
        <ModalLihatSemuaRiwayat
          riwayatList={riwayatList}
          onClose={() => setIsRiwayatModalOpen(false)}
          onReexport={handleReexport}
        />
      )}
    </div>
  );
}

/* ========================================================= */
/* MODAL EKSPOR SEMUA LAPORAN */
/* ========================================================= */
function ModalEksporSemua({
  onClose,
  onEkspor,
}: {
  onClose: () => void;
  onEkspor: (format: "csv" | "pdf", periode: string) => void;
}) {
  const [periode, setPeriode] = useState("Bulan Ini");
  const [format, setFormat] = useState<"csv" | "pdf">("pdf");

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 relative">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#025E43] flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-base text-gray-900">
              Ekspor Semua Laporan
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-gray-700 font-semibold mb-1.5">
              Pilih Periode Laporan
            </label>
            <div className="relative">
              <select
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-gray-800 font-medium focus:outline-none focus:border-[#025E43]"
              >
                <option value="Bulan Ini">Bulan Ini</option>
                <option value="Bulan Lalu">Bulan Lalu</option>
                <option value="Triwulan">Triwulan Ini</option>
                <option value="Tahun Ini">Tahun Ini</option>
              </select>
              <Calendar className="w-4 h-4 text-gray-400 absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1.5">
              Format Dokumen
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat("pdf")}
                className={`p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${format === "pdf" ? "border-[#025E43] bg-emerald-50/50 text-[#025E43] font-bold" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
              >
                <FileText className="w-5 h-5 text-red-500" />
                <div className="text-left">
                  <div className="text-xs">Format PDF</div>
                  <div className="text-[10px] text-gray-400 font-normal">Siap cetak</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFormat("csv")}
                className={`p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${format === "csv" ? "border-[#025E43] bg-emerald-50/50 text-[#025E43] font-bold" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
              >
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <div className="text-left">
                  <div className="text-xs">CSV (.csv)</div>
                  <div className="text-[10px] text-gray-400 font-normal">Buka di Excel</div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            onClick={() => onEkspor(format, periode)}
            className="bg-[#025E43] hover:bg-[#024a35] text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Laporan</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================= */
/* MODAL LIHAT SEMUA RIWAYAT EKSPOR */
/* ========================================================= */
function ModalLihatSemuaRiwayat({
  riwayatList,
  onClose,
  onReexport,
}: {
  riwayatList: EksporItem[];
  onClose: () => void;
  onReexport: (item: EksporItem) => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl p-6 shadow-2xl space-y-4 relative max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="font-bold text-base text-gray-900">
              Semua Riwayat Ekspor
            </h3>
            <p className="text-xs text-gray-500">
              Riwayat tersimpan di browser ini. Aksi akan mengekspor ulang periode yang sama.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-gray-50 z-10">
              <tr className="border-b border-gray-200 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Nama File</th>
                <th className="py-3 px-4">Tipe Laporan</th>
                <th className="py-3 px-4">Dibuat Oleh</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {riwayatList.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-gray-50/80 transition-colors"
                >
                  <td className="py-3 px-4 font-bold text-gray-900 flex items-center gap-2">
                    {item.format === "pdf" ? (
                      <FileText className="w-4 h-4 text-red-500 shrink-0" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span className="truncate max-w-[200px]">
                      {item.namaFile}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-600">
                    {item.tipeLaporan}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={item.dibuatOleh} src={item.avatar} size={20} />
                      <span>{item.dibuatOleh}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{item.tanggal}</td>
                  <td className="py-3 px-4">
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
                      <CheckCircle2 className="w-3 h-3" />
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onReexport(item)}
                      className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#025E43] font-bold rounded-lg text-[11px] flex items-center gap-1 ml-auto transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Ekspor Ulang</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-3 border-t border-gray-100 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================= */
/* TAB LAPORAN SETORAN */
/* ========================================================= */
function SetoranTab() {
  const [report, setReport] = useState<ReturnType<typeof summarizeSetoran> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const year = new Date().getFullYear();
    getAllSetoranLaporan()
      .then((rows) => {
        if (active) setReport(summarizeSetoran(rows, year));
      })
      .catch((cause) => {
        if (active) setError(cause.message || "Gagal memuat laporan setoran.");
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Laporan Setoran</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Rekap semua transaksi; berat dan poin dihitung dari setoran berhasil.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Total Transaksi Setoran
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(report?.total)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <PackageCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Berat Setoran Berhasil
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(report?.totalBerat, 2)}
              {report && (
                <span className="ml-1 text-xs font-normal text-gray-500">kg</span>
              )}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Poin Setoran Berhasil</span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(report?.totalPoin)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Rata-rata Berat Berhasil
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(report?.rataRataBerat, 2)}
              {report && <span className="ml-1 text-xs font-normal text-gray-500">kg</span>}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-gray-100 space-y-4">
          <h3 className="font-bold text-sm text-gray-900">
            Tren Berat Setoran Berhasil ({new Date().getFullYear()})
          </h3>
          <div className="h-64 w-full flex items-center justify-center">
            {!report ? (
              <p className="text-xs text-gray-400 italic">
                {error ? "Data grafik tidak tersedia." : "Memuat data grafik..."}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.trenBerat}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748B" }} />
                  <Tooltip formatter={(value) => [`${formatNumberID(Number(value), 2)} kg`, "Berat"]} />
                  <Area type="monotone" dataKey="val" stroke="#025E43" strokeWidth={3} fill="#025E43" fillOpacity={0.1} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-4 flex flex-col justify-between">
          <h3 className="font-bold text-sm text-gray-900">Transaksi per Label Jenis</h3>
          <div className="h-48 w-full flex items-center justify-center relative">
            {!report || report.komposisi.length === 0 ? (
              <p className="text-xs text-gray-400 italic">
                {!report && !error ? "Memuat data komposisi..." : "Belum ada setoran berhasil."}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={report.komposisi} innerRadius={55} outerRadius={75} paddingAngle={4} dataKey="value">
                    {report.komposisi.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${formatNumberID(Number(value))} transaksi`} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================= */
/* TAB LAPORAN SALDO */
/* ========================================================= */
function SaldoTab() {
  const [report, setReport] = useState<{
    totalSaldo: number;
    rataRataSaldo: number;
    totalSetoranBerhasil: number;
    tren: { name: string; masuk: number }[];
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const year = new Date().getFullYear();
    Promise.all([dashboardService.getSummary(), getAllSetoranLaporan()])
      .then(([{ data: summary }, rows]) => {
        const totalSaldo = parseReportNumber(summary.total_saldo, "total saldo");
        const totalNasabah = parseReportNumber(summary.total_nasabah, "total nasabah");
        const setoran = summarizeSetoran(rows, year);
        if (active) {
          setReport({
            totalSaldo,
            rataRataSaldo: totalNasabah === 0 ? 0 : totalSaldo / totalNasabah,
            totalSetoranBerhasil: setoran.nilaiSetoranBerhasil,
            tren: setoran.trenNilai,
          });
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message || "Gagal memuat laporan saldo.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Laporan Saldo</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Saldo saat ini dari ringkasan server dan kredit setoran yang berhasil.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Total Saldo Nasabah
            </span>
            <h3 className="text-xl font-black text-gray-900 mt-1">
              {formatRupiah(report?.totalSaldo)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Nilai Setoran Berhasil</span>
            <h3 className="text-xl font-black text-gray-900 mt-1">
              {formatRupiah(report?.totalSetoranBerhasil)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Saldo Keluar</span>
            <h3 className="text-sm font-bold text-gray-500 mt-1">Tidak tersedia</h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Rata-rata Saldo
            </span>
            <h3 className="text-xl font-black text-gray-900 mt-1">
              {formatRupiah(report?.rataRataSaldo)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <PieIcon className="w-5 h-5" />
          </div>
        </div>
      </div>
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
        Data mutasi/penarikan saldo belum tersedia dari API, sehingga saldo keluar
        tidak dihitung atau ditampilkan sebagai nol.
      </p>
      <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-4">
        <h3 className="font-bold text-sm text-gray-900">
          Nilai Setoran Berhasil per Bulan ({new Date().getFullYear()})
        </h3>
        <div className="h-60 w-full flex items-center justify-center">
          {!report ? (
            <p className="text-xs text-gray-400 italic">
              {error ? "Data grafik tidak tersedia." : "Memuat data grafik..."}
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.tren}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                <Bar dataKey="masuk" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================================================= */
/* TAB LAPORAN NASABAH */
/* ========================================================= */
function NasabahTab() {
  const [stats, setStats] = useState<{
    total: number;
    aktif: number;
    baru: number;
    nonaktif: number;
  } | null>(null);
  const [lineDataPertumbuhan, setLineDataPertumbuhan] = useState<
    { name: string; val: number }[] | null
  >(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const year = new Date().getFullYear();
    Promise.all([
      api<{ total: number | string; aktif: number | string; baru: number | string }>(
        "/nasabah/stats",
      ),
      dashboardService.getNasabahTrend(year),
    ])
      .then(([{ data }, { data: trend }]) => {
        const total = parseReportNumber(data.total, "total nasabah");
        const aktif = parseReportNumber(data.aktif, "nasabah aktif");
        const baru = parseReportNumber(data.baru, "nasabah baru");
        if (aktif > total) throw new Error("Jumlah nasabah aktif melebihi total nasabah.");
        if (!Array.isArray(trend.data)) throw new Error("Data grafik nasabah tidak valid.");
        const monthlyData = trend.data.map((value, index) => ({
          name: BULAN_LAPORAN[index] ?? `Bulan ${index + 1}`,
          val: parseReportNumber(value, "tren nasabah"),
        }));
        if (active) {
          setStats({ total, aktif, baru, nonaktif: total - aktif });
          setLineDataPertumbuhan(monthlyData);
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message || "Gagal memuat laporan nasabah.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Laporan Nasabah</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Ringkasan status nasabah dan pertumbuhan bulanan tahun {new Date().getFullYear()}.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Total Nasabah
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(stats?.total)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Nasabah Aktif
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(stats?.aktif)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Nasabah Baru
            </span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(stats?.baru)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserPlus className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Nonaktif</span>
            <h3 className="text-2xl font-black text-gray-900 mt-1">
              {formatNumberID(stats?.nonaktif)}
            </h3>
          </div>
          <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <UserX className="w-5 h-5" />
          </div>
        </div>
      </div>
      <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-4">
        <h3 className="font-bold text-sm text-gray-900">Pertumbuhan Nasabah</h3>
        <div className="h-64 w-full flex items-center justify-center">
          {!lineDataPertumbuhan ? (
            <p className="text-xs text-gray-400 italic">
              {error ? "Data grafik tidak tersedia." : "Memuat data grafik..."}
            </p>
          ) : lineDataPertumbuhan.length === 0 ? (
            <p className="text-xs text-gray-400 italic">
              Belum ada data pertumbuhan nasabah pada tahun ini.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineDataPertumbuhan}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="val" stroke="#8B5CF6" strokeWidth={3} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
