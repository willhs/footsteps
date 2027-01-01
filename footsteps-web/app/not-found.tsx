export default function NotFound() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Page not found</h1>
      <p>We couldn’t find the page you’re looking for.</p>
      {/* A plain link: the map reads its address once a page load (lib/flags.ts). */}
      <a href="/">Return home</a>
    </main>
  );
}
