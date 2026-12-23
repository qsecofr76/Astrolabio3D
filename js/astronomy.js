/**
 * Astrolabio3D — Motore Astronomico e Proiezione Stereografica
 * Progetto: Astrolabio3D di Enio Vanzin
 *
 * Proiezione stereografica dal Polo Sud celeste sul piano equatoriale.
 * Convenzione assi sul fronte dello strumento:
 *   +Y = Meridiano superiore (Sud, verso il Trono)
 *   -Y = Meridiano inferiore (Nord)
 *   -X = Est (sorgere)
 *   +X = Ovest (tramonto)
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const OBLIQUITY_DEG = 23.4393;
export const OBLIQUITY_RAD = OBLIQUITY_DEG * DEG2RAD;

// Raggio dell'equatore normalizzato affinché il Tropico del Capricorno abbia raggio = 1.0
export const R_CAPRICORN = 1.0;
export const R_EQUATOR = R_CAPRICORN / Math.tan((90 + OBLIQUITY_DEG) * 0.5 * DEG2RAD);
export const R_CANCER = R_EQUATOR * Math.tan((90 - OBLIQUITY_DEG) * 0.5 * DEG2RAD);

// Geometria esatta dell'anello dell'eclittica sulla Rete (in coordinate Rete con LST = 0h)
// Solstizio d'estate (RA = 6h, Dec = +23.44°) sta a theta = 90° + 90° = 180° (-X)
// Solstizio d'inverno (RA = 18h, Dec = -23.44°) sta a theta = 90° + 270° = 0° (+X)
export const ECLIPTIC_RADIUS = (R_CAPRICORN + R_CANCER) * 0.5;
export const ECLIPTIC_CENTER_X = (R_CAPRICORN - R_CANCER) * 0.5;
export const ECLIPTIC_CENTER_Y = 0;

export const ZODIAC_SIGNS = [
  { name: 'Ariete', symbol: '♈', latin: 'ARIES', startLon: 0 },
  { name: 'Toro', symbol: '♉', latin: 'TAVRVS', startLon: 30 },
  { name: 'Gemelli', symbol: '♊', latin: 'GEMINI', startLon: 60 },
  { name: 'Cancro', symbol: '♋', latin: 'CANCER', startLon: 90 },
  { name: 'Leone', symbol: '♌', latin: 'LEO', startLon: 120 },
  { name: 'Vergine', symbol: '♍', latin: 'VIRGO', startLon: 150 },
  { name: 'Bilancia', symbol: '♎', latin: 'LIBRA', startLon: 180 },
  { name: 'Scorpione', symbol: '♏', latin: 'SCORPIVS', startLon: 210 },
  { name: 'Sagittario', symbol: '♐', latin: 'SAGITTARIVS', startLon: 240 },
  { name: 'Capricorno', symbol: '♑', latin: 'CAPRICORNVS', startLon: 270 },
  { name: 'Acquario', symbol: '♒', latin: 'AQVARIVS', startLon: 300 },
  { name: 'Pesci', symbol: '♓', latin: 'PISCES', startLon: 330 },
];

export const MONTHS_IT = [
  { name: 'Gennaio', short: 'GEN', days: 31 },
  { name: 'Febbraio', short: 'FEB', days: 28 },
  { name: 'Marzo', short: 'MAR', days: 31 },
  { name: 'Aprile', short: 'APR', days: 30 },
  { name: 'Maggio', short: 'MAG', days: 31 },
  { name: 'Giugno', short: 'GIU', days: 30 },
  { name: 'Luglio', short: 'LUG', days: 31 },
  { name: 'Agosto', short: 'AGO', days: 31 },
  { name: 'Settembre', short: 'SET', days: 30 },
  { name: 'Ottobre', short: 'OTT', days: 31 },
  { name: 'Novembre', short: 'NOV', days: 30 },
  { name: 'Dicembre', short: 'DIC', days: 31 },
];

export const LATITUDE_PRESETS = [
  { id: 'treviso', name: 'Treviso', lat: 45.67, lon: 12.24 },
  { id: 'venezia', name: 'Venezia', lat: 45.44, lon: 12.32 },
  { id: 'milano', name: 'Milano', lat: 45.46, lon: 9.19 },
  { id: 'firenze', name: 'Firenze', lat: 43.77, lon: 11.25 },
  { id: 'roma', name: 'Roma', lat: 41.90, lon: 12.50 },
  { id: 'palermo', name: 'Palermo', lat: 38.12, lon: 13.36 },
  { id: 'fes', name: 'Fès (Marocco)', lat: 34.06, lon: -5.00 },
  { id: 'parigi', name: 'Parigi', lat: 48.86, lon: 2.35 },
  { id: 'londra', name: 'Londra', lat: 51.51, lon: -0.13 },
];

/**
 * Catalogo di 24 stelle brillanti classiche da astrolabio (coordinate J2000).
 * RA in ore decimali [0, 24), Dec in gradi [-23.4°, +70°].
 */
export const ASTROLABE_STARS = [
  { name: 'Sirio', latin: 'Sirius', constellation: 'Canis Major', raH: 6.7525, dec: -16.716, mag: -1.46 },
  { name: 'Arturo', latin: 'Arcturus', constellation: 'Boötes', raH: 14.2610, dec: 19.182, mag: -0.05 },
  { name: 'Vega', latin: 'Vega', constellation: 'Lyra', raH: 18.6156, dec: 38.784, mag: 0.03 },
  { name: 'Capella', latin: 'Capella', constellation: 'Auriga', raH: 5.2782, dec: 45.998, mag: 0.08 },
  { name: 'Rigel', latin: 'Rigel', constellation: 'Orion', raH: 5.2423, dec: -8.202, mag: 0.13 },
  { name: 'Procione', latin: 'Procyon', constellation: 'Canis Minor', raH: 7.6550, dec: 5.225, mag: 0.34 },
  { name: 'Betelgeuse', latin: 'Betelgeuse', constellation: 'Orion', raH: 5.9195, dec: 7.407, mag: 0.42 },
  { name: 'Altair', latin: 'Altair', constellation: 'Aquila', raH: 19.8464, dec: 8.868, mag: 0.76 },
  { name: 'Aldebaran', latin: 'Aldebaran', constellation: 'Taurus', raH: 4.5987, dec: 16.509, mag: 0.86 },
  { name: 'Spica', latin: 'Spica', constellation: 'Virgo', raH: 13.4199, dec: -11.161, mag: 0.97 },
  { name: 'Polluce', latin: 'Pollux', constellation: 'Gemini', raH: 7.7553, dec: 28.026, mag: 1.14 },
  { name: 'Deneb', latin: 'Deneb', constellation: 'Cygnus', raH: 20.6905, dec: 45.280, mag: 1.25 },
  { name: 'Regolo', latin: 'Regulus', constellation: 'Leo', raH: 10.1395, dec: 11.967, mag: 1.36 },
  { name: 'Castore', latin: 'Castor', constellation: 'Gemini', raH: 7.5767, dec: 31.888, mag: 1.58 },
  { name: 'Bellatrix', latin: 'Bellatrix', constellation: 'Orion', raH: 5.4189, dec: 6.350, mag: 1.64 },
  { name: 'Alnath', latin: 'Elnath', constellation: 'Taurus', raH: 5.4382, dec: 28.607, mag: 1.65 },
  { name: 'Mirfak', latin: 'Mirfak', constellation: 'Perseus', raH: 3.4054, dec: 49.861, mag: 1.79 },
  { name: 'Alpheratz', latin: 'Alpheratz', constellation: 'Andromeda', raH: 0.1398, dec: 29.091, mag: 2.06 },
  { name: 'Rasalhague', latin: 'Rasalhague', constellation: 'Ophiuchus', raH: 17.5822, dec: 12.560, mag: 2.08 },
  { name: 'Algol', latin: 'Algol', constellation: 'Perseus', raH: 3.1361, dec: 40.956, mag: 2.12 },
  { name: 'Denebola', latin: 'Denebola', constellation: 'Leo', raH: 11.8177, dec: 14.572, mag: 2.14 },
  { name: 'Alphecca', latin: 'Alphecca', constellation: 'Corona Borealis', raH: 15.5781, dec: 26.715, mag: 2.22 },
  { name: 'Markab', latin: 'Markab', constellation: 'Pegasus', raH: 23.0793, dec: 15.205, mag: 2.49 },
  { name: 'Hamal', latin: 'Hamal', constellation: 'Aries', raH: 2.1196, dec: 23.462, mag: 2.00 },
];

/**
 * Principali costellazioni (segmenti [raH, dec] J2000 reali) proiettate in stereografica sulla Rete.
 * Ogni costellazione è una lista di polilinee (array di coppie [raH, dec]).
 */
export const CONSTELLATION_LINES = [
  {
    name: 'Orione',
    polylines: [
      [[5.9195, 7.407], [5.4189, 6.350], [5.5334, -0.299], [5.6036, -1.202], [5.6793, -1.943], [5.9195, 7.407]],
      [[5.5334, -0.299], [5.2423, -8.202], [5.7959, -9.670], [5.6793, -1.943]],
    ],
  },
  {
    name: 'Orsa Maggiore',
    polylines: [
      [[13.7923, 49.313], [13.3987, 54.925], [12.9005, 55.960], [12.2571, 57.033], [11.0621, 61.751], [11.0307, 56.382], [11.8972, 53.695], [12.2571, 57.033]],
    ],
  },
  {
    name: 'Cassiopea',
    polylines: [
      [[0.1529, 59.150], [0.6751, 56.537], [0.9451, 60.717], [1.4303, 60.235], [1.9066, 63.670]],
    ],
  },
  {
    name: 'Cigno',
    polylines: [
      [[20.6905, 45.280], [20.3705, 40.257], [19.5120, 27.960]],
      [[20.7702, 33.970], [20.3705, 40.257], [19.7496, 45.131]],
    ],
  },
  {
    name: 'Lira',
    polylines: [
      [[18.6156, 38.784], [18.7460, 37.605], [18.8347, 33.363], [18.9824, 32.690], [18.9125, 36.899], [18.7460, 37.605]],
    ],
  },
  {
    name: 'Leone',
    polylines: [
      [[10.1395, 11.967], [10.1223, 16.763], [10.3329, 19.841], [10.2782, 23.417], [9.8793, 26.007]],
      [[10.3329, 19.841], [11.2351, 20.524], [11.8177, 14.572], [11.2373, 15.429], [10.1395, 11.967]],
    ],
  },
  {
    name: 'Gemelli',
    polylines: [
      [[7.5767, 31.888], [7.7553, 28.026], [7.3356, 21.982], [6.6285, 16.399]],
      [[7.5767, 31.888], [6.7322, 25.131], [6.2478, 22.507]],
    ],
  },
  {
    name: 'Toro',
    polylines: [
      [[5.4382, 28.607], [4.5987, 16.509], [4.4770, 15.628], [4.3299, 15.628], [4.4777, 19.180], [5.6274, 21.143]],
    ],
  },
  {
    name: 'Pegaso',
    polylines: [
      [[23.0793, 15.205], [23.0629, 28.083], [0.1398, 29.091], [0.2206, 15.184], [23.0793, 15.205]],
    ],
  },
  {
    name: 'Boote',
    polylines: [
      [[14.2610, 19.182], [14.7498, 27.074], [15.2582, 33.315], [15.0323, 40.391], [14.5347, 38.308], [14.2610, 19.182]],
    ],
  },
  {
    name: 'Cane Maggiore',
    polylines: [
      [[6.7525, -16.716], [6.3783, -17.956]],
      [[6.7525, -16.716], [7.0633, -15.633], [7.1399, -23.833]],
    ],
  },
  {
    name: 'Aquila',
    polylines: [
      [[19.7710, 10.613], [19.8464, 8.868], [19.9219, 6.407]],
      [[19.0902, 13.863], [19.8464, 8.868], [20.1884, -0.821]],
    ],
  },
];

/**
 * Raggio stereografico normalizzato per una declinazione delta (in gradi).
 */
export function stereoRadius(decDeg) {
  return R_EQUATOR * Math.tan((90 - decDeg) * 0.5 * DEG2RAD);
}

/**
 * Coordinate (x, y) normalizzate di una stella nel sistema locale della Rete (LST = 0h).
 * Nel frame Rete: +Y corrisponde a RA = 0h (punto vernale),
 * e RA cresce in senso antiorario (verso Est = -X).
 */
export function starRetePosition(raHours, decDeg) {
  const r = stereoRadius(decDeg);
  const theta = Math.PI * 0.5 + (raHours / 24) * Math.PI * 2;
  return {
    x: r * Math.cos(theta),
    y: r * Math.sin(theta),
    r,
    theta,
  };
}

/**
 * Coordinate (x, y) normalizzate di un punto sull'eclittica di longitudine eclittica lonDeg [0, 360).
 */
export function eclipticPointOnRete(lonDeg) {
  const lam = lonDeg * DEG2RAD;
  const sinDec = Math.sin(OBLIQUITY_RAD) * Math.sin(lam);
  const decDeg = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD2DEG;
  let raRad = Math.atan2(Math.cos(OBLIQUITY_RAD) * Math.sin(lam), Math.cos(lam));
  if (raRad < 0) raRad += Math.PI * 2;
  const raH = (raRad * RAD2DEG) / 15;
  return { ...starRetePosition(raH, decDeg), raH, decDeg };
}

/**
 * Calcola il cerchio di un almucantarat (altezza costante altDeg) in coordinate timpano normalizzate.
 * Ritorna { cx: 0, cy, radius }
 */
export function almucantarCircle(latDeg, altDeg) {
  const phi = latDeg * DEG2RAD;
  const a = altDeg * DEG2RAD;
  const ySouth = R_EQUATOR / Math.tan((phi + a) * 0.5);
  const yNorth = R_EQUATOR * Math.tan((a - phi) * 0.5);
  return {
    cx: 0,
    cy: (ySouth + yNorth) * 0.5,
    radius: Math.abs(ySouth - yNorth) * 0.5,
  };
}

/**
 * Calcola lo Zenit e il Nadir in coordinate timpano normalizzate.
 */
export function zenithNadir(latDeg) {
  const phi = latDeg * DEG2RAD;
  const yZ = R_EQUATOR * Math.tan((Math.PI * 0.5 - phi) * 0.5);
  const yN = -R_EQUATOR / Math.tan((Math.PI * 0.5 - phi) * 0.5);
  return { yZ, yN };
}

/**
 * Calcola il cerchio di un azimut (azDeg misurato dal Sud, es. 15, 30, ..., 75, -15, ...)
 * Passa per Zenit e Nadir. Per azDeg === 0 è il meridiano verticale x = 0.
 */
export function azimuthCircle(latDeg, azDeg) {
  const { yZ, yN } = zenithNadir(latDeg);
  const ym = (yZ + yN) * 0.5;
  const h = (yZ - yN) * 0.5;
  const azRad = azDeg * DEG2RAD;
  const cx = h * Math.tan(azRad);
  const radius = Math.abs(h / Math.cos(azRad));
  return { cx, cy: ym, radius };
}

/**
 * Converte giorno dell'anno [1..365] in etichetta data leggibile in italiano.
 */
export function dayOfYearToDateLabel(dayOfYear) {
  let d = Math.max(1, Math.min(365, Math.round(dayOfYear)));
  for (const m of MONTHS_IT) {
    if (d <= m.days) {
      return `${d} ${m.name}`;
    }
    d -= m.days;
  }
  return '31 Dicembre';
}

/**
 * Ritorna il giorno dell'anno [1..365] per un oggetto Date.
 */
export function dateToDayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.max(1, Math.min(365, Math.floor(diff / oneDay)));
}

/**
 * Calcola longitudine eclittica solare, ascensione retta, declinazione ed equazione del tempo
 * per un dato giorno dell'anno (1..365) e ora solare locale (0..24).
 */
export function solarEphemeris(dayOfYear, solarHours = 12) {
  const fractionalDay = dayOfYear + (solarHours - 12) / 24;
  const g = (2 * Math.PI / 365) * (fractionalDay - 1);

  const decRad =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const decDeg = decRad * RAD2DEG;

  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));

  const meanLon = ((fractionalDay - 80) / 365.2422) * 360;
  const meanAnomaly = ((fractionalDay - 3) / 365.2422) * 360 * DEG2RAD;
  let eclLonDeg = (meanLon + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) % 360;
  if (eclLonDeg < 0) eclLonDeg += 360;

  const lam = eclLonDeg * DEG2RAD;
  let raRad = Math.atan2(Math.cos(OBLIQUITY_RAD) * Math.sin(lam), Math.cos(lam));
  if (raRad < 0) raRad += Math.PI * 2;
  const raHours = (raRad * RAD2DEG) / 15;

  const hourAngleHours = solarHours - 12;
  let lstHours = (raHours + hourAngleHours) % 24;
  if (lstHours < 0) lstHours += 24;

  const signIdx = Math.floor(eclLonDeg / 30) % 12;
  const sign = ZODIAC_SIGNS[signIdx];
  const degInSign = eclLonDeg - signIdx * 30;

  return {
    decDeg,
    raHours,
    eclLonDeg,
    eqTimeMin,
    lstHours,
    sign,
    degInSign,
  };
}

/**
 * Calcola altezza e azimut (dal Nord in senso orario: N=0°, E=90°, S=180°, O=270°)
 * di un corpo celeste dato (latDeg, decDeg, hourAngleHours).
 */
export function horizontalCoords(latDeg, decDeg, hourAngleHours) {
  const phi = latDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const H = hourAngleHours * 15 * DEG2RAD;

  const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altDeg = altRad * RAD2DEG;

  const y = -Math.sin(H) * Math.cos(dec);
  const x = Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(H) * Math.sin(phi);
  let azDeg = Math.atan2(y, x) * RAD2DEG;
  if (azDeg < 0) azDeg += 360;

  return { altDeg, azDeg };
}

/**
 * Calcola altezza e azimut del Sole per latitudine, giorno e ora solare.
 */
export function solarPosition(latDeg, dayOfYear, solarHours) {
  const eph = solarEphemeris(dayOfYear, solarHours);
  const horiz = horizontalCoords(latDeg, eph.decDeg, solarHours - 12);
  return { ...eph, ...horiz };
}

/**
 * Formatta ore decimali in HH:MM.
 */
export function formatHours(hours) {
  let h = ((hours % 24) + 24) % 24;
  let hh = Math.floor(h);
  let mm = Math.round((h - hh) * 60);
  if (mm === 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Formatta gradi decimali in GG° MM'.
 */
export function formatDegMin(deg) {
  const sign = deg < 0 ? '−' : '';
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  return `${sign}${d}° ${String(m).padStart(2, '0')}'`;
}
