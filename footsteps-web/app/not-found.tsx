export default function NotFound() {
  return (
    <div style={{ padding: 24 }}>
      <h2>Page not found</h2>
      <p>We couldn’t find the page you’re looking for.</p>
      {/* A plain link: the map reads its address once a page load (lib/flags.ts). */}
      <a href="/">Return home</a>
    </div>
  );
}
