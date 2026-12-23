/**
 * Astrolabio3D — Generatore di Texture Procedurali Incise ad Alta Risoluzione
 * Progetto: Astrolabio3D di Enio Vanzin
 *
 * Genera le incisioni su Canvas2D per:
 *   1. Lembo frontale della Mater (24 ore romane + 360°)
 *   2. Timpano dinamico in vera proiezione stereografica per qualsiasi latitudine
 *   3. Dorso completo della Mater (quadranti altezza, zodiaco, calendario, quadrato delle ombre)
 *   4. Mappa di rugosità/spazzolatura radiale dell'ottone
 */

import * as THREE from 'three';
import {
  R_CAPRICORN,
  R_EQUATOR,
  R_CANCER,
  ZODIAC_SIGNS,
  MONTHS_IT,
  almucantarCircle,
  azimuthCircle,
  zenithNadir,
  formatDegMin,
} from './astronomy.js';

const ROMAN_24 = [
  'XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI',
  'XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI',
];

/**
 * Texture radiale spazzolata per roughness/bump dell'ottone antico.
 */
export function createBrushedBrassTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#999999';
  ctx.fillRect(0, 0, size, size);

  for (let r = 2; r < size * 0.5; r += 1.4) {
    const v = 135 + Math.floor(Math.sin(r * 0.7) * 18 + (Math.random() - 0.5) * 28);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Crea la texture incisa del Lembo frontale della Mater (anello esterno).
 * Nel piano XY (fronte): +Y è in alto (Sud / XII mezzogiorno).
 */
export function createLimbTexture(size = 1536) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.495;

  // Sfondo ottone caldo
  const grad = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
  grad.addColorStop(0, '#c8a258');
  grad.addColorStop(0.55, '#d6b267');
  grad.addColorStop(1, '#a9823c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const ink = '#24190c';
  const accent = '#472f12';

  // Cerchi concentrici del lembo
  const rInner = R * 0.828;
  const rDegIn = R * 0.835;
  const rDegMid = R * 0.885;
  const rHourIn = R * 0.892;
  const rOuter = R * 0.985;

  ctx.strokeStyle = ink;
  [rInner, rDegMid, rHourIn, rOuter].forEach((rr, idx) => {
    ctx.lineWidth = idx === 0 || idx === 3 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Tacche 360° (ogni 1°, 5°, 15°)
  for (let deg = 0; deg < 360; deg++) {
    const a = -Math.PI / 2 + (deg * Math.PI) / 180;
    const isMajor = deg % 15 === 0;
    const isMid = deg % 5 === 0;
    const r0 = rDegIn;
    const r1 = isMajor ? rDegMid : isMid ? rDegIn + (rDegMid - rDegIn) * 0.68 : rDegIn + (rDegMid - rDegIn) * 0.4;
    ctx.strokeStyle = isMajor ? ink : accent;
    ctx.lineWidth = isMajor ? 2.4 : isMid ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 24 Ore Romane in senso orario a partire dal Mezzogiorno (XII in alto = -PI/2)
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(size * 0.028)}px Georgia, "Times New Roman", serif`;

  for (let h = 0; h < 24; h++) {
    const a = -Math.PI / 2 + (h / 24) * Math.PI * 2;
    const rText = (rHourIn + rOuter) * 0.5;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rText, cy + Math.sin(a) * rText);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(ROMAN_24[h], 0, 0);
    ctx.restore();

    // Separatore ora
    const aSep = a + Math.PI / 24;
    ctx.strokeStyle = 'rgba(36,25,12,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(aSep) * rHourIn, cy + Math.sin(aSep) * rHourIn);
    ctx.lineTo(cx + Math.cos(aSep) * rOuter, cy + Math.sin(aSep) * rOuter);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Disegna/aggiorna la texture del Timpano in vera proiezione stereografica per la latitudine latDeg.
 * Può essere richiamata dinamicamente ogni volta che l'utente cambia latitudine!
 */
export function drawTympanCanvas(canvas, latDeg, cityName = '') {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const scale = size * 0.478; // corrisponde a R_CAPRICORN = 1.0

  // Conversione coordinate matematiche (+Y verso l'alto) -> Canvas (+Y verso il basso)
  const toX = (x) => cx + x * scale;
  const toY = (y) => cy - y * scale;

  ctx.clearRect(0, 0, size, size);

  // Fondo ottone satinato leggermente più scuro del lembo per staccare dalla Rete
  const bg = ctx.createRadialGradient(cx, cy, scale * 0.05, cx, cy, scale * 1.05);
  bg.addColorStop(0, '#b59352');
  bg.addColorStop(0.65, '#9f7d40');
  bg.addColorStop(1, '#846530');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Clip al cerchio del Tropico del Capricorno (bordo del timpano)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, scale * R_CAPRICORN, 0, Math.PI * 2);
  ctx.clip();

  // Calcola l'orizzonte (almucantarat 0°)
  const horizon = almucantarCircle(latDeg, 0);

  // Leggera ombreggiatura della zona "sotto l'orizzonte" (notte / ore ineguali)
  ctx.save();
  ctx.fillStyle = 'rgba(20, 14, 7, 0.22)';
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'destination-out';
  // Non usiamo destination-out sullo sfondo: disegniamo solo una velatura sopra l'orizzonte
  ctx.restore();

  // Velatura luminosa sopra l'orizzonte (emisfero visibile del cielo)
  ctx.save();
  ctx.beginPath();
  ctx.arc(toX(horizon.cx), toY(horizon.cy), horizon.radius * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 232, 175, 0.13)';
  ctx.fill();
  ctx.restore();

  // 1. Azimut (solo sopra l'orizzonte)
  ctx.save();
  ctx.beginPath();
  ctx.arc(toX(horizon.cx), toY(horizon.cy), horizon.radius * scale, 0, Math.PI * 2);
  ctx.clip();

  for (let az = -75; az <= 75; az += 15) {
    if (az === 0) continue;
    const c = azimuthCircle(latDeg, az);
    ctx.strokeStyle = az % 30 === 0 ? 'rgba(34, 22, 10, 0.55)' : 'rgba(34, 22, 10, 0.30)';
    ctx.lineWidth = az % 30 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.arc(toX(c.cx), toY(c.cy), c.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Ore ineguali (12 archi sotto l'orizzonte tra Capricorno, Equatore e Cancro)
  ctx.save();
  // Clip fuori dall'orizzonte (sotto l'orizzonte)
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.arc(toX(horizon.cx), toY(horizon.cy), horizon.radius * scale, 0, Math.PI * 2, true);
  ctx.clip('evenodd');

  // Calcoliamo gli archi delle ore ineguali dividendo in 12 parti gli archi notturni dei 3 cerchi
  const circlesForHours = [R_CANCER, R_EQUATOR, R_CAPRICORN];
  const nightArcEndpoints = circlesForHours.map((r) => {
    // Intersezione del cerchio r con il cerchio dell'orizzonte (cx=0, cy=horizon.cy, R=horizon.radius)
    const d = horizon.cy;
    const R = horizon.radius;
    // x^2 + y^2 = r^2  e  x^2 + (y - d)^2 = R^2 => y = (r^2 + d^2 - R^2) / (2d)
    const yInt = (r * r + d * d - R * R) / (2 * d);
    const clampedY = Math.max(-r, Math.min(r, yInt));
    const xInt = Math.sqrt(Math.max(0, r * r - clampedY * clampedY));
    // Punto Ovest (+x) e Est (-x) sull'orizzonte; la notte passa dal basso (-Y = -PI/2)
    const aWest = Math.atan2(clampedY, xInt); // in (-PI/2, PI/2)
    const aEast = Math.atan2(clampedY, -xInt); // in (PI/2, PI) o (-PI, -PI/2)
    // Portiamo entrambi in modo che l'arco notturno vada da aWest (senso orario verso -PI/2) a aEastNorm
    let aEastBelow = aEast;
    if (aEastBelow > aWest) aEastBelow -= Math.PI * 2;
    return { r, aWest, aEastBelow };
  });

  ctx.strokeStyle = 'rgba(28, 18, 8, 0.52)';
  ctx.lineWidth = 1.6;
  for (let h = 1; h <= 11; h++) {
    const t = h / 12;
    const pts = nightArcEndpoints.map(({ r, aWest, aEastBelow }) => {
      const a = aWest + t * (aEastBelow - aWest);
      return { x: r * Math.cos(a), y: r * Math.sin(a) };
    });
    // Disegna arco tramite circonferenza passante per i 3 punti (Cancro, Equatore, Capricorno)
    const circ = circleFrom3Points(pts[0], pts[1], pts[2]);
    if (circ && circ.r < 30) {
      ctx.beginPath();
      ctx.arc(toX(circ.cx), toY(circ.cy), circ.r * scale, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(toX(pts[0].x), toY(pts[0].y));
      ctx.lineTo(toX(pts[2].x), toY(pts[2].y));
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Linea del Crepuscolo Astronomico (-18°)
  const twilight = almucantarCircle(latDeg, -18);
  ctx.save();
  ctx.strokeStyle = 'rgba(40, 22, 10, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(toX(twilight.cx), toY(twilight.cy), twilight.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4. Almucantarat (ogni 5°, marcati ogni 10°)
  for (let alt = 5; alt <= 85; alt += 5) {
    const c = almucantarCircle(latDeg, alt);
    const isMajor = alt % 10 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(28, 17, 7, 0.78)' : 'rgba(28, 17, 7, 0.36)';
    ctx.lineWidth = isMajor ? 2.1 : 1.1;
    ctx.beginPath();
    ctx.arc(toX(c.cx), toY(c.cy), c.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Orizzonte (0°) marcato
  ctx.strokeStyle = '#1b1005';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(toX(horizon.cx), toY(horizon.cy), horizon.radius * scale, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Tropico del Cancro, Equatore Celeste, Tropico del Capricorno
  const drawRefCircle = (r, color, width, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawRefCircle(R_CANCER, '#3d240b', 2.2, [8, 6]);
  drawRefCircle(R_EQUATOR, '#201205', 2.8);
  drawRefCircle(R_CAPRICORN, '#1b1005', 3.6);

  // 7. Meridiano (asse verticale Sud-Nord) e Linea Est-Ovest
  ctx.strokeStyle = '#201205';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - scale);
  ctx.lineTo(cx, cy + scale);
  ctx.moveTo(cx - scale, cy);
  ctx.lineTo(cx + scale, cy);
  ctx.stroke();

  // 8. Punto dello Zenit
  const { yZ } = zenithNadir(latDeg);
  ctx.fillStyle = '#1b1005';
  ctx.beginPath();
  ctx.arc(toX(0), toY(yZ), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e7c986';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 9. Etichette degli almucantarat lungo il meridiano (10°, 20°, ..., 80°)
  ctx.fillStyle = '#1a1005';
  ctx.font = `700 ${Math.round(size * 0.017)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let alt = 10; alt <= 80; alt += 10) {
    const c = almucantarCircle(latDeg, alt);
    const yBottom = c.cy - c.radius; // punto sul lato verso il polo / Nord
    const py = toY(yBottom);
    if (py > cy - scale * 0.94 && py < cy + scale * 0.94) {
      ctx.fillText(`${alt}°`, cx + 18, py - 2);
    }
  }

  // 10. Iscrizione della latitudine nella parte inferiore (sotto il centro)
  ctx.fillStyle = '#1d1206';
  ctx.font = `700 ${Math.round(size * 0.025)}px Georgia, serif`;
  ctx.fillText(`LATITVDO ${formatDegMin(latDeg)} N`, cx, cy + scale * 0.78);
  if (cityName) {
    ctx.font = `600 ${Math.round(size * 0.018)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(29, 18, 6, 0.8)';
    ctx.fillText(cityName.toUpperCase(), cx, cy + scale * 0.84);
  }

  // Etichette cardinali interne
  ctx.font = `700 ${Math.round(size * 0.02)}px Georgia, serif`;
  ctx.fillStyle = '#241608';
  ctx.fillText('MERIDIES (S)', cx, cy - scale * 0.93);
  ctx.fillText('ORIENS (E)', cx - scale * 0.82, cy - 16);
  ctx.fillText('OCCIDENS (O)', cx + scale * 0.80, cy - 16);

  ctx.restore();
}

export function createTympanTexture(latDeg, cityName = '', size = 1536) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawTympanCanvas(canvas, latDeg, cityName);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { texture: tex, canvas };
}

/**
 * Crea la texture incisa del Dorso della Mater:
 *  - 4 quadranti di altezza (0°–90°) sul bordo esterno
 *  - Anello zodiacale (12 segni, 360°)
 *  - Anello calendario eccentrico (12 mesi)
 *  - Quadrato delle ombre nella metà inferiore (Umbra Recta / Umbra Versa, scala 12)
 *  - Diagramma delle ore ineguali nella metà superiore + firma Astrolabio3D
 */
export function createBackTexture(size = 1536) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.49;

  // Sfondo ottone dorato antico
  const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  bg.addColorStop(0, '#c8a35a');
  bg.addColorStop(0.75, '#b68f48');
  bg.addColorStop(1, '#926f32');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const ink = '#211408';
  const softInk = 'rgba(33, 20, 8, 0.55)';

  // Raggi degli anelli concentrici
  const rOut = R * 0.985;
  const rAltIn = R * 0.885;
  const rZodIn = R * 0.775;
  const rCalIn = R * 0.655;

  // Cerchi separatori
  ctx.strokeStyle = ink;
  [rOut, rAltIn, rZodIn, rCalIn].forEach((rr, idx) => {
    ctx.lineWidth = idx === 0 || idx === 3 ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 1. Scala altezze 0°–90° in ciascuno dei 4 quadranti
  ctx.font = `700 ${Math.round(size * 0.017)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg < 360; deg++) {
    const a = (deg * Math.PI) / 180;
    const is10 = deg % 10 === 0;
    const is5 = deg % 5 === 0;
    const r0 = rAltIn;
    const r1 = is10 ? rAltIn + (rOut - rAltIn) * 0.48 : is5 ? rAltIn + (rOut - rAltIn) * 0.34 : rAltIn + (rOut - rAltIn) * 0.2;
    ctx.strokeStyle = is10 ? ink : softInk;
    ctx.lineWidth = is10 ? 2.1 : is5 ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (is10) {
      // Distanza dall'asse orizzontale (0° all'orizzonte, 90° allo zenit/nadir)
      const q = deg % 90;
      const altVal = Math.floor(deg / 90) % 2 === 0 ? q : 90 - q;
      if (altVal > 0 && altVal <= 90) {
        const rTxt = rAltIn + (rOut - rAltIn) * 0.74;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * rTxt, cy + Math.sin(a) * rTxt);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = ink;
        ctx.fillText(`${altVal}`, 0, 0);
        ctx.restore();
      }
    }
  }

  // 2. Anello dello Zodiaco (12 segni, Ariete parte a Est/destra = 0° o -10° classico)
  ctx.font = `700 ${Math.round(size * 0.019)}px Georgia, serif`;
  for (let i = 0; i < 12; i++) {
    const startA = (-i * 30 * Math.PI) / 180; // senso antiorario come nei dorsi storici
    const midA = startA - (15 * Math.PI) / 180;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startA) * rZodIn, cy + Math.sin(startA) * rZodIn);
    ctx.lineTo(cx + Math.cos(startA) * rAltIn, cy + Math.sin(startA) * rAltIn);
    ctx.stroke();

    const rTxt = (rZodIn + rAltIn) * 0.5;
    ctx.save();
    ctx.translate(cx + Math.cos(midA) * rTxt, cy + Math.sin(midA) * rTxt);
    ctx.rotate(midA + Math.PI / 2);
    ctx.fillStyle = ink;
    ctx.fillText(`${ZODIAC_SIGNS[i].symbol} ${ZODIAC_SIGNS[i].latin}`, 0, 0);
    ctx.restore();
  }

  // 3. Anello Calendario (12 mesi allineati al 21 Marzo = 0° Ariete)
  ctx.font = `700 ${Math.round(size * 0.017)}px Georgia, serif`;
  let dayAcc = 0;
  for (let i = 0; i < 12; i++) {
    const m = MONTHS_IT[i];
    // 20 Marzo ≈ giorno 79 -> angolo 0
    const aStart = -((dayAcc - 79) / 365) * Math.PI * 2;
    const aMid = -((dayAcc + m.days * 0.5 - 79) / 365) * Math.PI * 2;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(aStart) * rCalIn, cy + Math.sin(aStart) * rCalIn);
    ctx.lineTo(cx + Math.cos(aStart) * rZodIn, cy + Math.sin(aStart) * rZodIn);
    ctx.stroke();

    const rTxt = (rCalIn + rZodIn) * 0.5;
    ctx.save();
    ctx.translate(cx + Math.cos(aMid) * rTxt, cy + Math.sin(aMid) * rTxt);
    ctx.rotate(aMid + Math.PI / 2);
    ctx.fillStyle = ink;
    ctx.fillText(m.short, 0, 0);
    ctx.restore();

    dayAcc += m.days;
  }

  // Assi principali interni
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - rCalIn, cy);
  ctx.lineTo(cx + rCalIn, cy);
  ctx.moveTo(cx, cy - rCalIn);
  ctx.lineTo(cx, cy + rCalIn);
  ctx.stroke();

  // 4. Semicerchio superiore: Archi delle ore ineguali
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rCalIn - 3, Math.PI, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = softInk;
  ctx.lineWidth = 1.6;
  for (let h = 1; h <= 6; h++) {
    const rad = (rCalIn * h) / 6;
    ctx.beginPath();
    ctx.arc(cx, cy - rad * 0.5, rad * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.font = `700 ${Math.round(size * 0.021)}px Georgia, serif`;
  ctx.fillText('ASTROLABIO 3D', cx, cy - rCalIn * 0.56);
  ctx.font = `italic 600 ${Math.round(size * 0.017)}px Georgia, serif`;
  ctx.fillText('DI ENIO VANZIN', cx, cy - rCalIn * 0.44);
  ctx.restore();

  // 5. Semicerchio inferiore: Quadrato delle Ombre (Umbra Recta & Umbra Versa, 12 divisioni)
  const sqW = rCalIn * 0.64;
  const sqH = rCalIn * 0.64;
  const sqTop = cy;
  const sqBot = cy + sqH;
  const sqLeft = cx - sqW;
  const sqRight = cx + sqW;

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(sqLeft, sqTop, sqW * 2, sqH);

  // Bordo graduato interno del quadrato delle ombre
  const band = sqW * 0.13;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sqLeft + band, sqTop, (sqW - band) * 2, sqH - band);

  // Divisioni 1..12 su Umbra Recta (orizzontale) e Umbra Versa (verticale)
  ctx.font = `700 ${Math.round(size * 0.013)}px Georgia, serif`;
  ctx.fillStyle = ink;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    // Umbra Recta (basso sinistra e basso destra)
    const xL = cx - t * sqW;
    const xR = cx + t * sqW;
    ctx.beginPath();
    ctx.moveTo(xL, sqBot);
    ctx.lineTo(xL, sqBot - band);
    ctx.moveTo(xR, sqBot);
    ctx.lineTo(xR, sqBot - band);
    ctx.stroke();

    // Umbra Versa (lati sinistro e destro)
    const yV = sqTop + t * sqH;
    ctx.beginPath();
    ctx.moveTo(sqLeft, yV);
    ctx.lineTo(sqLeft + band, yV);
    ctx.moveTo(sqRight, yV);
    ctx.lineTo(sqRight - band, yV);
    ctx.stroke();

    if (i % 3 === 0) {
      ctx.fillText(`${i}`, xR - sqW / 24, sqBot - band * 0.5);
      ctx.fillText(`${i}`, xL + sqW / 24, sqBot - band * 0.5);
      ctx.fillText(`${i}`, sqRight - band * 0.5, yV - sqH / 24);
      ctx.fillText(`${i}`, sqLeft + band * 0.5, yV - sqH / 24);
    }
  }

  // Etichette Umbra Recta / Umbra Versa
  ctx.font = `700 ${Math.round(size * 0.015)}px Georgia, serif`;
  ctx.fillText('VMBRA RECTA', cx, sqBot - band - 18);
  ctx.save();
  ctx.translate(sqLeft + band + 18, cy + sqH * 0.45);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('VMBRA VERSA', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(sqRight - band - 18, cy + sqH * 0.45);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('VMBRA VERSA', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Helper geometrico: circonferenza passante per 3 punti (p1, p2, p3).
 */
function circleFrom3Points(p1, p2, p3) {
  const ax = p1.x, ay = p1.y;
  const bx = p2.x, by = p2.y;
  const cx = p3.x, cy = p3.y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const r = Math.hypot(ux - ax, uy - ay);
  return { cx: ux, cy: uy, r };
}
