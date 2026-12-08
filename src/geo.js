// Zona de estación: círculo de ZONE_M metros alrededor de un punto, como anillo [[lat, lng]...] cerrado.
export const ZONE_M = 500; // ≈ 6 min a pie
export const circle = ({ lat, lng }, r = ZONE_M) => Array.from({ length: 49 }, (_, i) => {
  const a = (i / 48) * 2 * Math.PI;
  return [lat + (r / 110574) * Math.sin(a), lng + (r / (111320 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a)];
});
