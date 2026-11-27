/**
 * @file Pure astronomical local sunrise & sunset calculation (IST) for India coordinates.
 * Helps women know exact local dusk/darkness hours without external API calls.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number) {
  return (rad * 180) / Math.PI;
}

function formatIstMinutes(utcMinutes: number): string {
  const istTotal = ((Math.round(utcMinutes) + 330) % 1440 + 1440) % 1440;
  const hh = String(Math.floor(istTotal / 60)).padStart(2, "0");
  const mm = String(istTotal % 60).padStart(2, "0");
  return `${hh}:${mm} IST`;
}

export function computeLocalSunTimesIst(lat: number, lng: number, date = new Date()): {
  sunriseIst: string;
  sunsetIst: string;
} {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = toRad(lat);
  const cosHa =
    Math.cos(toRad(90.833)) / (Math.cos(latRad) * Math.cos(decl)) -
    Math.tan(latRad) * Math.tan(decl);
  const clampedHa = Math.max(-1, Math.min(1, cosHa));
  const haDeg = toDeg(Math.acos(clampedHa));

  const sunriseUtcMin = 720 - 4 * (lng + haDeg) - eqTime;
  const sunsetUtcMin = 720 - 4 * (lng - haDeg) - eqTime;

  return {
    sunriseIst: formatIstMinutes(sunriseUtcMin),
    sunsetIst: formatIstMinutes(sunsetUtcMin),
  };
}

