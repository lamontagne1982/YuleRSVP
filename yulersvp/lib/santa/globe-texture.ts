import { geoEquirectangular, geoGraticule10, geoPath } from "d3-geo";
import { borders, land } from "./world";
import { RAW_STOPS } from "./route";

/**
 * Paints the globe's colour map and its city-lights map onto canvases
 * (equirectangular, 2:1). Original artwork, generated at runtime, no image files.
 */
export function paintGlobeTextures(width: number) {
  const height = width / 2;
  const k = width / 4096; // line widths are tuned at 4096px

  const projection = geoEquirectangular()
    .scale(width / (2 * Math.PI))
    .translate([width / 2, height / 2]);
  const yAt = (lat: number) => (projection([0, lat]) as [number, number])[1];

  /* ---- colour map --------------------------------------------------- */
  const color = document.createElement("canvas");
  color.width = width;
  color.height = height;
  const c = color.getContext("2d")!;
  const path = geoPath(projection, c);

  // Moonlit ocean: deeper toward the poles.
  const ocean = c.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, "#0b2342");
  ocean.addColorStop(0.3, "#123c6b");
  ocean.addColorStop(0.5, "#16497f");
  ocean.addColorStop(0.7, "#123c6b");
  ocean.addColorStop(1, "#0b2342");
  c.fillStyle = ocean;
  c.fillRect(0, 0, width, height);

  // Gentle wave texture so the sea is not flat.
  c.globalAlpha = 0.05;
  c.strokeStyle = "#9fd0ff";
  c.lineWidth = 1.2 * k;
  for (let y = 0; y < height; y += 14 * k) {
    c.beginPath();
    for (let x = 0; x <= width; x += 24 * k) {
      const yy = y + Math.sin(x / (90 * k) + y) * 2.5 * k;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();
  }
  c.globalAlpha = 1;

  // Graticule.
  c.beginPath();
  path(geoGraticule10());
  c.strokeStyle = "rgba(190, 225, 255, 0.07)";
  c.lineWidth = 1.5 * k;
  c.stroke();

  // Shallow-water halo around every coast.
  c.beginPath();
  path(land);
  c.strokeStyle = "rgba(110, 200, 255, 0.16)";
  c.lineWidth = 22 * k;
  c.lineJoin = "round";
  c.stroke();
  c.strokeStyle = "rgba(140, 220, 255, 0.18)";
  c.lineWidth = 9 * k;
  c.stroke();

  // Land: snowy at high latitudes, evergreen in between, warmer near the tropics.
  const ground = c.createLinearGradient(0, 0, 0, height);
  const stop = (lat: number, col: string) => ground.addColorStop(yAt(lat) / height, col);
  stop(90, "#f4f8fb");
  stop(66, "#dfe9f0");
  stop(58, "#5f9a7b");
  stop(50, "#2f7352");
  stop(30, "#3a7c4f");
  stop(15, "#4f8a4c");
  stop(0, "#3f8a55");
  stop(-20, "#4f8a4c");
  stop(-40, "#2f7352");
  stop(-55, "#5f9a7b");
  stop(-62, "#dfe9f0");
  stop(-90, "#f4f8fb");
  c.beginPath();
  path(land);
  c.fillStyle = ground;
  c.fill();

  // Soft inner light so continents feel rounded, then crisp coastline.
  c.save();
  c.clip();
  c.strokeStyle = "rgba(255, 255, 255, 0.14)";
  c.lineWidth = 10 * k;
  c.beginPath();
  path(land);
  c.stroke();
  c.restore();

  c.beginPath();
  path(borders);
  c.strokeStyle = "rgba(255, 250, 235, 0.28)";
  c.lineWidth = 1.6 * k;
  c.stroke();

  c.beginPath();
  path(land);
  c.strokeStyle = "rgba(210, 245, 225, 0.75)";
  c.lineWidth = 2.2 * k;
  c.stroke();

  /* ---- city lights (emissive) --------------------------------------- */
  const lights = document.createElement("canvas");
  lights.width = width;
  lights.height = height;
  const l = lights.getContext("2d")!;
  l.fillStyle = "#000";
  l.fillRect(0, 0, width, height);

  // Scatter of small-town lights, only on land.
  const landMask = c.getImageData(0, 0, width, height).data;
  const isLand = (x: number, y: number) => {
    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    // ocean is blue-dominant; land is green or snow
    return landMask[i + 1] > landMask[i + 2] - 8 || landMask[i] > 200;
  };
  let seed = 2412;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  l.globalCompositeOperation = "lighter";
  for (let n = 0; n < 6500; n++) {
    const lng = rand() * 360 - 180;
    const lat = 64 - Math.pow(rand(), 0.8) * 110; // denser in the north
    const [x, y] = projection([lng, lat]) as [number, number];
    if (!isLand(x, y)) continue;
    const r = Math.max(0.6, (0.6 + rand() * 1.1) * k * 1.6);
    l.fillStyle = `rgba(255, ${190 + Math.floor(rand() * 40)}, ${110 + Math.floor(rand() * 60)}, ${0.3 + rand() * 0.5})`;
    l.beginPath();
    l.arc(x, y, r, 0, Math.PI * 2);
    l.fill();
  }

  // Warm glows for every city on Santa's route.
  for (const [, , lat, lng, , weight] of RAW_STOPS) {
    const [x, y] = projection([lng, lat]) as [number, number];
    const r = (7 + Math.min(18, Math.sqrt(weight) * 2.8)) * k;
    const g = l.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255, 236, 190, 0.95)");
    g.addColorStop(0.25, "rgba(255, 196, 110, 0.55)");
    g.addColorStop(1, "rgba(255, 150, 60, 0)");
    l.fillStyle = g;
    l.beginPath();
    l.arc(x, y, r, 0, Math.PI * 2);
    l.fill();
  }

  return { color, lights };
}
