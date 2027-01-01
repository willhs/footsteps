// What had arrived where and when (lib/waysOfLife.ts): the 1° table behind the ways of life, and the hover card's land use through it.
import { arrivedAt as at, gatedLandUse } from './waysOfLife';

describe('arrivedAt', () => {
  it('has nothing domesticated in the modelled deep past', () => {
    expect(at(36, 33, -10001)).toEqual({ crops: false, herds: false });
    expect(at(36, 33, -20000)).toEqual({ crops: false, herds: false });
  });

  it('has crops and herds in the Fertile Crescent by 7000 BCE', () => {
    expect(at(38, 36, -7000)).toEqual({ crops: true, herds: true });
  });

  it('has no herd animals in Australia before 1788 and has them by 1800', () => {
    expect(at(145, -30, 1700).herds).toBe(false);
    expect(at(145, -30, 1700).crops).toBe(false);
    expect(at(151, -34, 1800).herds).toBe(true);
  });

  it('has no herds in eastern North America before Europeans, but crops (squash, maize) by 1000 CE', () => {
    expect(at(-85, 38, 1000)).toEqual({ crops: true, herds: false });
  });

  it('has llamas in the Andes but not the Amazon lowlands before 1500', () => {
    expect(at(-70, -15, 1000).herds).toBe(true);
    expect(at(-60, -5, 1000).herds).toBe(false);
  });

  // Research 0027: herding is attested here, so the gate must not call these places herd-less.
  it('has herd animals at Moscow and Bergen, which the table once left out', () => {
    expect(at(37.6, 55.75, 1900).herds).toBe(true);
    expect(at(5.3, 60.4, 1900).herds).toBe(true);
    expect(at(37.6, 55.75, -4000).herds).toBe(false); // Fatyanovo is c. 2900 BCE
  });

  // Research 0029: the South Caucasus date (~8 ka) must not reach the steppe north of the mountains.
  it('has herds south of the Caucasus by 6000 BCE, and north of it only from 4000 BCE', () => {
    expect(at(44.8, 41.4, -6000).herds).toBe(true);
    expect(at(45, 44, -5000).herds).toBe(false);
    expect(at(45, 44, -4000).herds).toBe(true);
    expect(at(46, 42.5, -4000).herds).toBe(true); // the strip between the South Caucasus and the steppe claims
  });

  it('has Sami reindeer at Lovozero and on the Tersky coast from 1500', () => {
    expect(at(35, 68, 1400).herds).toBe(false);
    expect(at(35, 68, 1500).herds).toBe(true);
    expect(at(36.6, 66.4, 1900).herds).toBe(true);
  });

  it('keeps the early Volga herds south of 60N, and the Russian north south of 66N', () => {
    expect(at(40, 57, -2000).herds).toBe(true);
    expect(at(45, 61, 1100).herds).toBe(false); // north of Fatyanovo-Balanovo
    expect(at(45, 61, 1200).herds).toBe(true);
    expect(at(45, 66.5, 1600).herds).toBe(false); // east of the Kola reindeer, before the Nenets herds
  });

  it('has herds in the Mauritanian Adrar and Puntland from the first millennia BCE, not before', () => {
    expect(at(-12.5, 22.5, 1500).herds).toBe(true);
    expect(at(-12.5, 22.5, -5000).herds).toBe(false);
    expect(at(52.5, 7.5, 1500).herds).toBe(true);
  });

  it('has cattle in Hawaii from the 1790s and in New Zealand from 1814, so not before Europeans', () => {
    expect(at(-155.5, 19.7, 1700).herds).toBe(false);
    expect(at(-155.5, 19.7, 1800).herds).toBe(true);
    expect(at(174.8, -36.85, 1800).herds).toBe(false);
    expect(at(174.8, -36.85, 1900).herds).toBe(true);
  });

  it('has crops and herds in the Azores from the Portuguese settlement, not before', () => {
    for (const [lon, lat] of [[-25.7, 37.78], [-27.2, 38.72], [-28.7, 38.58]]) {
      expect(at(lon, lat, 1400)).toEqual({ crops: false, herds: false });
      expect(at(lon, lat, 1500)).toEqual({ crops: true, herds: true });
    }
  });

  it('has no crops in New Zealand before Polynesian settlement', () => {
    expect(at(175, -38, 1000).crops).toBe(false);
  });
});

describe('gatedLandUse', () => {
  it('drops grazing in Australia before 1788 but keeps it in the Andes', () => {
    expect(gatedLandUse({ crop: 0.1, grazing: 0.3 }, 145, -30, 1700)).toEqual({ crop: 0, grazing: 0 });
    expect(gatedLandUse({ crop: 0.1, grazing: 0.3 }, -70, -15, 1000)).toEqual({ crop: 0.1, grazing: 0.3 });
  });
});
