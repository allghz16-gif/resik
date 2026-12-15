"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { nasabahApi, type NasabahCreated, type NasabahStatus } from "@/services/nasabah-api.service";
import {
  ConfirmSaveModal,
  FailedSaveModal,
  SuccessSaveModal,
} from "@/components/features/nasabah/nasabah-add-modals";

type FormValue = {
  nama: string;
  nik: string;
  telepon: string;
  email: string;
  alamat: string;
  status: NasabahStatus;
};

const EMPTY_FORM: FormValue = {
  nama: "",
  nik: "",
  telepon: "",
  email: "",
  alamat: "",
  status: "aktif",
};

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("62")) return digits.slice(2);
  return digits.startsWith("0") ? digits.slice(1) : digits;
}

function getErrorDetails(error: unknown) {
  if (error instanceof ApiError) {
    const fieldLabels: Record<string, string> = {
      nama: "Nama lengkap",
      nik: "NIK",
      telepon: "Nomor telepon",
      alamat: "Alamat",
      email: "Email",
    };
    const reasons = Object.entries(error.errors ?? {})
      .filter(([, message]) => Boolean(message))
      .map(([field, message]) =>
        field === "_" ? message : `${fieldLabels[field] ?? field}: ${message}`,
      );
    return {
      reasons: reasons.length > 0 ? reasons : [error.message],
      code: error.status > 0 ? `HTTP ${error.status}` : "NETWORK",
    };
  }
  return {
    reasons: [error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan data."],
    code: "UNKNOWN",
  };
}

export default function NasabahCreateForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormValue>(EMPTY_FORM);
  const [showConfirm, setShowConfirm] = useState(false);
  const [created, setCreated] = useState<NasabahCreated | null>(null);
  const [failure, setFailure] = useState<{ reasons: string[]; code: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    setSaving(true);
    setFailure(null);

    try {
      const payload = new FormData();
      payload.append("nama", form.nama.trim());
      payload.append("nik", form.nik.trim());
      payload.append("telepon", normalizePhone(form.telepon));
      payload.append("alamat", form.alamat.trim());
      payload.append("status", form.status);
      if (form.email.trim()) payload.append("email", form.email.trim());

      const { data } = await nasabahApi.create(payload);
      setShowConfirm(false);
      setCreated(data);
    } catch (error) {
      setShowConfirm(false);
      setFailure(getErrorDetails(error));
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setCreated(null);
    setFailure(null);
    setForm(EMPTY_FORM);
  };

  return (
    <>
      <div className="space-y-6 pb-12">
        <header>
          <div className="mb-1 flex items-center gap-1.5 text-xs text-gray-500">
            <button type="button" onClick={() => router.push("/nasabah")} className="hover:underline">
              Data Nasabah
            </button>
            <span aria-hidden="true">&gt;</span>
            <span className="font-medium text-emerald-800">Tambah</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Tambah Nasabah</h1>
          <p className="mt-1 text-sm text-gray-500">
            Lengkapi informasi nasabah baru Bank Sampah RESIK.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="max-w-3xl space-y-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6"
        >
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Informasi Nasabah</h2>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              Nama lengkap *
              <input
                required
                maxLength={100}
                value={form.nama}
                onChange={(event) => setForm({ ...form, nama: event.target.value })}
                autoComplete="name"
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              NIK *
              <input
                required
                type="text"
                inputMode="numeric"
                minLength={16}
                maxLength={16}
                pattern="[0-9]{16}"
                value={form.nik}
                onChange={(event) =>
                  setForm({
                    ...form,
                    nik: event.target.value.replace(/\D/g, "").slice(0, 16),
                  })
                }
                placeholder="16 digit NIK"
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              Nomor telepon *
              <input
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.telepon}
                onChange={(event) => setForm({ ...form, telepon: event.target.value })}
                placeholder="081234567890"
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              />
              <span className="font-normal text-gray-400">
                Format nomor Indonesia diterima; konfirmasi akan menampilkan +62.
              </span>
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              Email <span className="font-normal text-gray-400">(opsional)</span>
              <input
                type="email"
                maxLength={150}
                autoComplete="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              Alamat *
              <textarea
                required
                rows={3}
                minLength={5}
                maxLength={500}
                autoComplete="street-address"
                value={form.alamat}
                onChange={(event) => setForm({ ...form, alamat: event.target.value })}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
              Status akun
              <select
                value={form.status}
                onChange={(event) => {
                  const status =
                    event.target.value === "nonaktif" ? "nonaktif" : "aktif";
                  setForm({ ...form, status });
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-emerald-700"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </label>
          </section>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={() => router.push("/nasabah")}
              className="rounded-lg border border-gray-200 px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#025E43] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#014a35]"
            >
              Lanjutkan
            </button>
          </div>
        </form>
      </div>

      {showConfirm && (
        <ConfirmSaveModal
          nama={form.nama.trim()}
          nik={form.nik.trim()}
          telepon={normalizePhone(form.telepon)}
          alamat={form.alamat.trim()}
          status={form.status}
          saving={saving}
          onCancel={() => setShowConfirm(false)}
          onConfirm={handleConfirm}
        />
      )}
      {created && (
        <SuccessSaveModal
          nasabah={created}
          onAddAnother={resetForm}
        />
      )}
      {failure && (
        <FailedSaveModal
          reasons={failure.reasons}
          code={failure.code}
          onRetry={() => {
            setFailure(null);
            setShowConfirm(true);
          }}
          onClose={() => setFailure(null)}
        />
      )}
    </>
  );
}
