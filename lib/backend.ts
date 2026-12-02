const rawBackendOrigin =
  process.env.NEXT_PUBLIC_BACKEND_URL?.trim() ||
  "https://be-admin-nasabah-resik.vercel.app";

export const BACKEND_ORIGIN = rawBackendOrigin.replace(/\/+$/, "");

export const API_BASE = `${BACKEND_ORIGIN}/api`;

export function backendAssetUrl(value: string | null | undefined) {
  if (!value) return null;
  if (/^(https?:|data:|blob:)/i.test(value)) return value;

  const path = value.startsWith("/") ? value : `/uploads/${value}`;
  return `${BACKEND_ORIGIN}${path}`;
}
