// Reaching into the running app from a browser script, shared by scripts/visual.mjs, phone-check.mjs and the browser checks (scripts/checks/).

/** The page's deck.gl `Deck`, found through React's own ref (no QA API in the app); kept as `window.__deck`. */
export async function connectDeck(page) {
  await page.waitForFunction(
    () => {
      for (const el of document.querySelectorAll('canvas')) {
        let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))];
        for (; f; f = f.return)
          for (let h = f.memoizedState; h; h = h.next) {
            if (h.memoizedState?.current?.deck?.layerManager) {
              window.__deck = h.memoizedState.current.deck;
              return true;
            }
          }
      }
      return false;
    },
    undefined,
    { timeout: 30_000 },
  );
}

/**
 * The people drawn nearest the screen centre, as a place and a screen point that `pickObject` returns that person at.
 * `margin` keeps the pick clear of the panels: pixels left off at the sides and at the top and bottom.
 */
export const pickPerson = (page, margin) =>
  page.evaluate(({ x: mx, y: my }) => {
    const d = window.__deck;
    const vp = d.getViewports()[0];
    const layer = d.props.layers.flat(Infinity).find((l) => l?.id === 'people');
    const cx = vp.width / 2;
    const cy = vp.height / 2;
    const near = [];
    for (let i = 0; i < (layer?.props.data.length ?? 0); i++) {
      const p = layer.props.data[i];
      const [x, y] = vp.project([...p.position, 0]);
      if (x > mx && x < vp.width - mx && y > my && y < vp.height - my) near.push({ p, x, y, d2: (x - cx) ** 2 + (y - cy) ** 2 });
    }
    near.sort((a, b) => a.d2 - b.d2 || (a.p.id < b.p.id ? -1 : 1)); // nearest the centre; the id breaks ties the same way every run
    for (const { x, y, p } of near.slice(0, 200)) {
      for (let dy = -30; dy <= 30; dy += 6)
        for (let dx = -30; dx <= 30; dx += 6) {
          const hit = d.pickObject({ x: x + dx, y: y + dy, radius: 3, layerIds: ['people'] });
          // On the map itself, not under a panel: a real tap there must reach it.
          if (hit?.object && !document.elementFromPoint(x + dx, y + dy)?.closest('.ov-panel'))
            return { x: x + dx, y: y + dy, lon: p.position[0], lat: p.position[1] };
        }
    }
    return null;
  }, margin);

/** Real touch events (Playwright has only `tap`). `fingers(t)` gives each finger's [x, y] at t from 0 to 1. */
export async function gesture(cdp, page, fingers, steps = 20) {
  const points = (t) => fingers(t).map(([x, y], id) => ({ x, y, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(i / steps) });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
}
