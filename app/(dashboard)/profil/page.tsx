"use client";

import React, { useState, useRef, useEffect, ChangeEvent } from "react";
import {
  Camera,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  User,
  Eye,
  EyeOff,
  Save,
  Loader2,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { backendAssetUrl } from "@/lib/backend";
import { formatTanggal, getInitials } from "@/lib/utils";

type AdminProfileData = {
  nama: string;
  email: string;
  telepon: string;
  foto_url: string | null;
  created_at: string | null;
};

type PhotoCrop = {
  zoom: number;
  positionX: number;
  positionY: number;
  rotation: number;
};

const CANVAS_SIZE = 512;
const DEFAULT_CROP: PhotoCrop = {
  zoom: 1,
  positionX: 0,
  positionY: 0,
  rotation: 0,
};

function getCropOffsetLimit(image: HTMLImageElement, crop: PhotoCrop) {
  const radians = (crop.rotation * Math.PI) / 180;
  const rotatedWidth =
    Math.abs(image.width * Math.cos(radians)) +
    Math.abs(image.height * Math.sin(radians));
  const rotatedHeight =
    Math.abs(image.width * Math.sin(radians)) +
    Math.abs(image.height * Math.cos(radians));
  const scale =
    Math.max(CANVAS_SIZE / rotatedWidth, CANVAS_SIZE / rotatedHeight) *
    crop.zoom *
    1.05;

  return {
    scale,
    x: Math.max(0, (rotatedWidth * scale - CANVAS_SIZE) / 2),
    y: Math.max(0, (rotatedHeight * scale - CANVAS_SIZE) / 2),
  };
}

function drawPhotoCrop(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  crop: PhotoCrop,
) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Tidak dapat memproses foto profil.");

  const radians = (crop.rotation * Math.PI) / 180;
  const offsetLimit = getCropOffsetLimit(image, crop);

  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  context.save();
  context.translate(
    CANVAS_SIZE / 2 + (crop.positionX / 100) * offsetLimit.x,
    CANVAS_SIZE / 2 + (crop.positionY / 100) * offsetLimit.y,
  );
  context.rotate(radians);
  context.scale(offsetLimit.scale, offsetLimit.scale);
  context.drawImage(image, -image.width / 2, -image.height / 2);
  context.restore();
}

function createCroppedPhoto(
  image: HTMLImageElement,
  crop: PhotoCrop,
  fileName: string,
) {
  const canvas = document.createElement("canvas");
  drawPhotoCrop(canvas, image, crop);

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Gagal memproses foto profil."));
        return;
      }
      resolve(new File([blob], fileName, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  });
}

export default function ProfilAdminPage() {
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // State Form & Profil
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [telepon, setTelepon] = useState("");
  const [tanggalGabung, setTanggalGabung] = useState("-");

  // State Password
  const [passwordLama, setPasswordLama] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");

  // State & Ref untuk Upload Foto
  const [avatarSrc, setAvatarSrc] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const [cropImage, setCropImage] = useState<HTMLImageElement | null>(null);
  const [cropSettings, setCropSettings] = useState<PhotoCrop>(DEFAULT_CROP);
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingCropImage, setPendingCropImage] =
    useState<HTMLImageElement | null>(null);
  const [pendingCropSettings, setPendingCropSettings] =
    useState<PhotoCrop>(DEFAULT_CROP);
  const [showCropEditor, setShowCropEditor] = useState(false);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const cropDragRef = useRef<{ pointerId: number; x: number; y: number } | null>(
    null,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (cropCanvasRef.current && pendingCropImage) {
      drawPhotoCrop(cropCanvasRef.current, pendingCropImage, pendingCropSettings);
    }
  }, [pendingCropImage, pendingCropSettings, showCropEditor]);

  // 1. Ambil data profil dari backend saat halaman dimuat
  useEffect(() => {
    const fetchProfil = async () => {
      try {
        setIsLoading(true);
        const { data } = await api<AdminProfileData>("/admin/profile");
        setNama(data.nama || "");
        setEmail(data.email || "");
        setTelepon(data.telepon || "");
        setAvatarSrc(backendAssetUrl(data.foto_url) ?? "");
        if (data.created_at) {
          setTanggalGabung(formatTanggal(data.created_at));
        }
      } catch (error) {
        console.error("Gagal memuat profil admin:", error);
        setProfileError(
          error instanceof Error ? error.message : "Gagal memuat profil admin.",
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfil();
  }, []);

  // Trigger klik input file saat tombol kamera diklik
  const handleCameraButtonClick = () => {
    fileInputRef.current?.click();
  };

  // Handler saat file gambar dipilih
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(previewUrl);
        setPendingPhotoFile(file);
        setPendingCropImage(image);
        setPendingCropSettings(DEFAULT_CROP);
        setShowCropEditor(true);
      };
      image.onerror = () => {
        URL.revokeObjectURL(previewUrl);
        alert("Foto tidak dapat dibuka. Silakan pilih gambar lain.");
      };
      image.src = previewUrl;
    }
    e.target.value = "";
  };

  const applyPhotoCrop = () => {
    if (!pendingCropImage || !pendingPhotoFile || !cropCanvasRef.current) return;
    drawPhotoCrop(cropCanvasRef.current, pendingCropImage, pendingCropSettings);
    setAvatarSrc(cropCanvasRef.current.toDataURL("image/jpeg", 0.92));
    setSelectedFile(pendingPhotoFile);
    setCropImage(pendingCropImage);
    setCropSettings(pendingCropSettings);
    setPendingPhotoFile(null);
    setPendingCropImage(null);
    setShowCropEditor(false);
  };

  const cancelPhotoCrop = () => {
    setPendingPhotoFile(null);
    setPendingCropImage(null);
    setShowCropEditor(false);
  };

  const handleCropPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handleCropPointerMove = (
    event: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !pendingCropImage) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const offsetLimit = getCropOffsetLimit(pendingCropImage, pendingCropSettings);
    const maxX = (offsetLimit.x * bounds.width) / CANVAS_SIZE;
    const maxY = (offsetLimit.y * bounds.height) / CANVAS_SIZE;
    const deltaX = event.clientX - drag.x;
    const deltaY = event.clientY - drag.y;
    cropDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };

    setPendingCropSettings((current) => ({
      ...current,
      positionX:
        maxX > 0
          ? Math.max(-100, Math.min(100, current.positionX + (deltaX / maxX) * 100))
          : current.positionX,
      positionY:
        maxY > 0
          ? Math.max(-100, Math.min(100, current.positionY + (deltaY / maxY) * 100))
          : current.positionY,
    }));
  };

  const handleCropPointerEnd = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (cropDragRef.current?.pointerId === event.pointerId) {
      cropDragRef.current = null;
    }
  };

  // 2. Simpan Perubahan Profil & Password ke Backend
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi konfirmasi password jika diisi
    if (passwordBaru && passwordBaru !== konfirmasiPassword) {
      alert("Konfirmasi password baru tidak sesuai!");
      return;
    }

    setIsSaving(true);

    try {
      const formData = new FormData();
      formData.append("nama", nama);
      formData.append("email", email);
      formData.append("telepon", telepon);
      if (passwordBaru) {
        formData.append("password_lama", passwordLama);
        formData.append("password_baru", passwordBaru);
      }
      if (selectedFile && cropImage) {
        const croppedPhoto = await createCroppedPhoto(
          cropImage,
          cropSettings,
          selectedFile.name.replace(/\.[^.]+$/, "") + ".jpg",
        );
        formData.append("foto", croppedPhoto);
      }

      const res = await api<null>("/admin/profile", {
        method: "PUT",
        body: formData, // Menggunakan FormData karena mendukung file upload
      });

      setSuccessMessage(res.message || "Profil berhasil diperbarui!");
      setPasswordLama("");
      setPasswordBaru("");
      setKonfirmasiPassword("");
    } catch (error) {
      console.error("Terjadi kesalahan:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan koneksi ke server.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-emerald-800 font-semibold text-xs gap-2">
        <Loader2 className="animate-spin h-6 w-6 text-[#064e3b]" />
        <span>Memuat informasi profil...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Header / Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
          <span className="text-[#064e3b] font-medium">Edit</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Kelola Profil</h1>
        <p className="text-xs text-gray-500 mt-1">
          Kelola informasi profil dan keamanan akun Anda.
        </p>
      </div>
      {profileError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          {profileError}
        </p>
      )}

      {/* Form Card Container */}
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-xs space-y-8">
        {/* Profile Avatar & Header Info */}
        <div className="flex items-center gap-5">
          <div className="relative">
            {avatarSrc ? (
              <button
                type="button"
                onClick={() => setShowPhotoPreview(true)}
                className="block cursor-zoom-in rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#064e3b] focus:ring-offset-2"
                aria-label="Lihat foto profil"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatarSrc}
                  alt={nama || "Admin"}
                  className="w-20 h-20 rounded-full object-cover border border-gray-200"
                />
              </button>
            ) : (
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border border-gray-200 bg-emerald-50 text-lg font-bold text-emerald-800"
                aria-label="Foto profil belum tersedia"
              >
                {nama ? getInitials(nama) : "?"}
              </div>
            )}
            {/* Input File Tersembunyi */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            {/* Tombol Kamera */}
            <button
              type="button"
              onClick={handleCameraButtonClick}
              className="absolute -bottom-1 -right-1 rounded-full border-2 border-white bg-[#064e3b] p-2 text-white shadow-md transition-colors hover:bg-[#04382a] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-gray-900">{nama}</h2>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                ADMIN
              </span>
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                <CheckCircle2 className="w-3 h-3" /> Akun Terverifikasi
              </span>
            </div>
            <p className="text-xs text-gray-400">
              Terdaftar sejak: {tanggalGabung}
            </p>
          </div>
        </div>

        {showCropEditor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div
              className="max-h-[90vh] w-full max-w-md space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900">Atur Foto Profil</h3>
                <button
                  type="button"
                  onClick={cancelPhotoCrop}
                  aria-label="Tutup pengaturan foto"
                  className="rounded-lg p-1 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-center text-xs text-gray-500">
                Geser foto untuk mengatur posisinya, lalu perbesar sesuai kebutuhan.
              </p>
              <div className="mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-full bg-gray-100 ring-4 ring-gray-100">
                <canvas
                  ref={cropCanvasRef}
                  className="h-full w-full touch-none cursor-grab object-contain active:cursor-grabbing"
                  aria-label="Pratinjau posisi dan rotasi foto profil"
                  onPointerDown={handleCropPointerDown}
                  onPointerMove={handleCropPointerMove}
                  onPointerUp={handleCropPointerEnd}
                  onPointerCancel={handleCropPointerEnd}
                />
              </div>

              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setPendingCropSettings((current) => ({
                      ...current,
                      rotation: (current.rotation - 90 + 360) % 360,
                    }))
                  }
                  className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Putar kiri
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPendingCropSettings((current) => ({
                      ...current,
                      rotation: (current.rotation + 90) % 360,
                    }))
                  }
                  className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <RotateCw className="h-4 w-4" />
                  Putar kanan
                </button>
              </div>

              <label className="block text-xs font-medium text-gray-700">
                Zoom: {pendingCropSettings.zoom.toFixed(1)}x
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.1"
                  value={pendingCropSettings.zoom}
                  onChange={(e) =>
                    setPendingCropSettings((current) => ({
                      ...current,
                      zoom: Number(e.target.value),
                    }))
                  }
                  className="mt-2 w-full accent-[#064e3b]"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelPhotoCrop}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={applyPhotoCrop}
                  className="rounded-lg bg-[#064e3b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#04382a]"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>
        )}

        {showPhotoPreview && avatarSrc && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
            onClick={() => setShowPhotoPreview(false)}
          >
            <button
              type="button"
              onClick={() => setShowPhotoPreview(false)}
              aria-label="Tutup pratinjau foto"
              className="absolute right-5 top-5 rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
            >
              <X className="h-6 w-6" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarSrc}
              alt={nama || "Foto profil"}
              className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {/* Section 1: Informasi Profil */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-l-4 border-[#064e3b] pl-3">
            <h3 className="text-sm font-bold text-gray-900">
              Informasi Profil
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Nama Lengkap
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-4 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20 font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-4 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20 font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Nomor Telepon
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={telepon}
                  onChange={(e) => setTelepon(e.target.value)}
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-4 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20 font-semibold"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Ubah Password */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center gap-2 border-l-4 border-[#064e3b] pl-3">
            <h3 className="text-sm font-bold text-gray-900">Ubah Password</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Password Lama <span className="text-gray-400 font-normal">(Opsional jika tidak diubah)</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showOldPassword ? "text" : "password"}
                  value={passwordLama}
                  onChange={(e) => setPasswordLama(e.target.value)}
                  placeholder="Masukkan password lama"
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-10 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowOldPassword(!showOldPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="hidden md:block"></div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Password Baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={passwordBaru}
                  onChange={(e) => setPasswordBaru(e.target.value)}
                  placeholder="Buat password baru"
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-10 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={konfirmasiPassword}
                  onChange={(e) => setKonfirmasiPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full bg-gray-50/70 border border-gray-200 rounded-xl text-xs pl-10 pr-10 py-3 text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold text-xs hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#064e3b] hover:bg-[#04382a] text-white font-bold text-xs shadow-md transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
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
      {successMessage && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-save-success-title"
            className="w-full max-w-sm rounded-3xl border border-gray-100 bg-white p-6 text-center shadow-2xl"
          >
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-600">
                <CheckCircle2 className="h-5 w-5" />
              </span>
            </div>
            <h2
              id="profile-save-success-title"
              className="text-base font-bold text-gray-900"
            >
              Profil Berhasil Diperbarui
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-gray-500">
              {successMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-xl bg-[#025E43] py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-[#014a35]"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
