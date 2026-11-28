/** The verb for the pointer in use: "Click" (or "Hover") with a mouse, "Tap" with a finger. CSS picks, so server and client agree. */
export default function ClickOrTap({ mouse = 'Click' }: { mouse?: 'Click' | 'Hover' }) {
  return (
    <>
      <span className="pointer-coarse:hidden">{mouse}</span>
      <span className="hidden pointer-coarse:inline">Tap</span>
    </>
  );
}
