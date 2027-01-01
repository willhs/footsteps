// The mistakes oneAddress.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
export const proofs = {
  'mode-written-in-the-hook': {
    mistake: 'a hook rewrites the address itself, beside the module that owns it (usePage wrote ?mode= until task 0055)',
    edit: [
      'footsteps-web/components/footsteps/mapState/usePage.ts',
      "  const phone = usePhone();\n",
      "  const phone = usePhone();\n  useEffect(() => window.history.replaceState(null, '', window.location.href), []);\n",
    ],
    expect: ['● has nothing else touching the address', 'mapState/usePage.ts: window.history.replaceState'],
  },
  'link-to-the-map-without-a-load': {
    mistake: 'next/link reached the map without a page load, so Forward showed the first load’s view under another address (task 0055 review)',
    edit: ['footsteps-web/app/not-found.tsx', 'export default function NotFound() {', "import Link from 'next/link';\n\nexport default function NotFound() {"],
    expect: ['● reaches the map only by loading a page', 'app/not-found.tsx: next/link'],
  },
};
