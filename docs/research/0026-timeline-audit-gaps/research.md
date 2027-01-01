---
id: research-0026-timeline-audit-gaps
type: research
purpose: "The four open gaps left by the timeline audit (Samoa before 1000 CE, Greenland in 800, Siberia in 1800, Australia 1000-1500), each measured on the served images and checked against papers found through OpenAlex"
date: 2026-12-06
tags: [research, population, hyde, timeline]
related: ["research/0015-world-model-audit/research.md", "research/0017-australia-philippines/research.md", "research/0019-farming-fronts-and-the-congo/research.md"]
---

# Closing the timeline audit's open gaps

Follows research 0015, 0017 and 0019. Papers were found or confirmed with the OpenAlex connector. "Abstract" means only the
abstract was read; Harris et al. 2020 was read in full on PMC through the browser on Will's Mac. HYDE figures are sums of the
served images (footsteps.willhs.me, 2026-12-06) in boxes, made with `measure.js` (copied from research 0019).

| Gap | Verdict | Change |
| --- | --- | --- |
| Samoa before 1000 CE | HYDE far too low (17 people at 0 CE) | `lib/regionTotals.ts` row, app only |
| Greenland in 800 CE | Near-empty is right | none |
| Siberia in 1800 | No longer near-empty in the served data | none |
| Australia 1000-1500 | Already raised in research 0017 | none |

## 1. Samoa before 1000 CE: raised to a genomic floor (changed, app only)

HYDE, box [-173, -15, -168, -13]: 0 people at 1000 BCE, 17 at 0 CE, 92 at 400, 478 at 800, 1,076 at 1000, 2,422 at 1200,
3,632 at 1300, 8,157 at 1500. Tonga next door (box [-176, -22.5, -173.5, -15.5], about a quarter of Samoa's land) has
2,516 at 1000 BCE and 4,431 at 1000 CE.

- Harris et al. 2020, *PNAS* 117:9458 (doi:10.1073/pnas.1913157117, PMC7196816), read in full: IBDNe on 1,197 Samoan
  genomes. The effective population size grows from ~3,000 years ago, then is "extremely low" until ~900-1,050 years ago:
  "the minimum Ne estimate is 700 to 900 individuals, and the largest is only 3,300 to 3,440 individuals". After that it grows
  past 10,000. They read this as support for a small early population, against a large one.
- Rieth, Morrison & Addison 2008, *J Isl Coast Archaeol* 3:214 (doi:10.1080/15564890802128975), abstract: after chronometric
  hygiene, "only by ~2300-2000 cal BP were a number of settlements occupied across the archipelago".
- Petchey 2001, *Radiocarbon* 43:63 (already cited in research 0019): Mulifanua Lapita, ~2,800 BP.

So Samoa was small but settled, not empty. HYDE's 17 people at 0 CE is below the genomic Ne by a factor of 50-200. A census
is normally larger than Ne (general population genetics, not a Samoan figure), so the largest early Ne, 3,440, is used as a
floor, not a best guess: the target is the minimum the genomes allow, so no census-to-Ne ratio is invented.

`REGION_TOTALS` row `samoa`: weight 0 at 1000 BCE (the first-settlement date), 1 at 0 CE (settled across the islands), held
to 1200 CE, back to HYDE by 1300 (HYDE's own 3,632 is above the floor then, so the hand-back rises rather than dips). The flat
3,440 from 0 to 1200 CE ignores the growth Harris dates to ~1000 CE; HYDE's own growth takes over at 1300. No regeneration needed.

## 2. Greenland in 800 CE: near-empty is right (no change)

Research 0015 noted Greenland "empty in 800 CE (Dorset people lived there until ~1300)". Measured with Iceland kept out
(boxes [-74, 59, -26, 84] and [-26, 68, -11, 84]): 45 people at 800, ~1,450-1,700 from 1000 to 1700, 6,500 at 1800.

- Bennike & Andreasen 2005, *Polar Record* 41:125 (doi:10.1017/s0032247404004127), abstract: musk-ox reached northwest
  Greenland "at a time when Greenland was uninhabited", and had "at least several hundred years" before the Late Dorset
  people arrived.
- Bennike 2013, *Polar Record* 50:113 (doi:10.1017/s0032247413000193), abstract: "at least a thousand years" before the Late
  Dorset arrived; the musk-ox survived the Late Dorset occupation and was killed off after the Thule arrived.
- Darwent & Foin 2010, *Geografisk Tidsskrift* 110:315 (doi:10.1080/00167223.2010.10669514), abstract: a Late Dorset and an
  early Thule dwelling at Cape Grinnell both date to ~700-500 cal BP (1250-1450 CE).
- Gulløv 2008, *J North Atlantic* (doi:10.3721/070425), abstract: Dorset people were still in Greenland in the 13th century.

The Dorset who were "there until ~1300" were Late Dorset, who came late, into a Greenland empty for centuries. A few dozen
people in 800 fits. **Unverified:** the date Late Dorset reached Greenland (often given as ~800-900 CE) was not read in a
source; if it is earlier than 800, HYDE's 45 is low but still the right order for a handful of camps.

Norse figures (Lynnerup 1998, *Meddelelser om Grønland* 24, doi:10.7146/mog-ms.v24.146787) were found but not read: if
HYDE's ~1,500 for 1000-1400 should include ~2,000 Norse plus Thule, it is low. A follow-up if anyone reads Lynnerup.

## 3. Siberia in 1800: no longer near-empty (no change)

Research 0015 said Siberia at 1800 "is nearly empty (the Sakha alone were ~200,000)". The served 1800 image (HYDE 1800):

| Box | People |
| --- | --- |
| Lena basin, Yakutsk region [105, 56, 160, 74] | 240,000 |
| East of the Yenisei [90, 52, 180, 78] | 1.21 million |
| West Siberia and the east Urals [60, 55, 90, 75] | 2.77 million |
| Chukotka and Kamchatka [150, 50, 180, 72] | 65,000 |

The Lena box alone holds more than research 0015's figure for the Sakha, so the remark no longer describes the data (it may have
been measured on an older image or box). The 1800 totals were not checked against a revision count: Russian sources found
through OpenAlex (Sosin 2020, doi:10.24158/fik.2020.12.20, on the Yakut region 1800-1830) could not be read from here.
**Unverified**, left as HYDE. The jump from 1700 to 1800 in West Siberia (0.95 to 2.77 million) is worth a look if a
revision-era figure turns up.

## 4. Australia 1000-1500: already done (no change)

Research 0017 (PR 176) raised Australia toward 935,000 by 1500 (Williams 2013); the app shows ~690,000 at 1000 CE on that ramp.
Will chose not to follow Williams' whole curve (its ~1.2 million peak near 1450 CE). Nothing new.
