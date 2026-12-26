// Integer centimetres avoid rounding an exact whole-day journey up by a day.
export function forecast(steps, cm, totalKm, freeKm, today = new Date()) {
  if (!Number.isInteger(steps) || steps < 1 || steps > 100000 ||
      !Number.isInteger(cm) || cm < 20 || cm > 150) return null;
  const distance = steps * cm;
  const daysFor = km => Math.ceil(Math.round(km * 100000) / distance);
  const days = daysFor(totalKm);
  const arrival = new Date(today);
  arrival.setHours(12, 0, 0, 0);
  arrival.setDate(arrival.getDate() + days - 1);
  return { arrival, days, dailyKm: distance / 100000, freeDays: daysFor(freeKm) };
}

// The preview starts near the first pass. 1,000 steps at 75 cm = 750 m.
export function walk(turn, stage) {
  const finish = Math.round(stage.km * 1000);
  const position = Math.min(6, Math.max(0, turn));
  const metres = finish - (6 - position) * 750;
  return {
    km: metres / 1000, progress: position / 6, arrived: position === 6,
    passed: metres >= Math.round(stage.landmarkKm * 1000),
  };
}
