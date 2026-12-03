"use client";

export default function AppErrorFallback({ reset }: { reset: () => void }) {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        background: "#f5efe0",
        color: "#1f2937",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "28rem",
          padding: "2rem",
          border: "1px solid #e5e7eb",
          borderRadius: "1rem",
          background: "#fff",
          boxShadow: "0 10px 25px rgb(0 0 0 / 8%)",
        }}
      >
        <h1 style={{ margin: "0 0 0.75rem", fontSize: "1.25rem", fontWeight: 700 }}>
          Terjadi kesalahan
        </h1>
        <p style={{ margin: "0 0 1.5rem", lineHeight: 1.6, color: "#4b5563" }}>
          Halaman tidak dapat ditampilkan. Silakan coba lagi.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            border: 0,
            borderRadius: "0.5rem",
            padding: "0.75rem 1rem",
            background: "#025e43",
            color: "#fff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Coba lagi
        </button>
      </section>
    </main>
  );
}
