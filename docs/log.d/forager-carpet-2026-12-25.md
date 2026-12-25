## [2026-12-25] fix | Ice age people no longer stop on straight lines or fill the map at one zoom step

- **Groups.** A 5′ cell with fewer people than one group now holds a whole group by chance (people ÷ group size, fixed per cell) instead of always one:
  110,276 groups at 19,835 BCE, not 1,259,694. Rows and the even carpet are gone ([settlements](ops/settlements.md)).
- **Zoom.** Groups fill in gradually from zoom 5.6 to 8 instead of all at 5.6 to 6.4.
- **Straight edges.** The two ice-age abandonment boxes fade over 300 km, in the app and the person cards alike.
- **Ice.** The margin is a smooth line with a thin rim at every zoom ([ice sheets](ops/ice-sheets.md)).
- **Year.** Modelled years read to the nearest century (19,800 BCE, not 19,835).
