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
};
