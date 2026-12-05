// Fallback for requests that never reach a language (the proxy normally adds /en or /ar first).
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", textAlign: "center", padding: "120px 18px" }}>
        <h1 style={{ fontWeight: 300 }}>Page not found</h1>
        <p>
          <a href="/en">English homepage</a> · <a href="/ar">العربية</a>
        </p>
      </body>
    </html>
  );
}
