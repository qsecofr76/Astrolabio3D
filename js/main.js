/**
 * Astrolabio3D — Controller Principale UI, Telemetria e Sincronizzazione
 * Progetto: Astrolabio3D di Enio Vanzin
 */

import {
  LATITUDE_PRESETS,
  DEG2RAD,
  RAD2DEG,
  solarPosition,
  horizontalCoords,
  dayOfYearToDateLabel,
  dateToDayOfYear,
  formatHours,
  formatDegMin,
} from './astronomy.js';
import { Astrolabe3DScene } from './astrolabe3d.js';

const appState = {
  latDeg: 45.67,
  cityName: 'Treviso',
  dayOfYear: 172, // 21 Giugno
  solarMinutes: 630, // 10:30
  autoSync: true,
  isBack: false,
  playing: false,
  reteLstHours: 0,
  ruleDeg: 90,
  alidadeDeg: 45,
  explodePct: 0,
  selectedStar: null,
  towerMode: false,
  towerDistM: 45,
  eyeHeightM: 1.65,
  towerTrueHeightM: 32,
  towerIsMystery: false,
};

// Elementi DOM
const el = {
  viewport: document.getElementById('viewport3d'),
  inspectorBadge: document.getElementById('inspectorBadge'),
  starInspectorBody: document.getElementById('starInspectorBody'),
  valSunAlt: document.getElementById('valSunAlt'),
  valSunAz: document.getElementById('valSunAz'),
  valSunDec: document.getElementById('valSunDec'),
  valLst: document.getElementById('valLst'),
  sliderExplode: document.getElementById('sliderExplode'),
  outExplode: document.getElementById('outExplode'),
  sliderRete: document.getElementById('sliderRete'),
  outRete: document.getElementById('outRete'),
  sliderRule: document.getElementById('sliderRule'),
  outRule: document.getElementById('outRule'),
  sliderAlidade: document.getElementById('sliderAlidade'),
  outAlidade: document.getElementById('outAlidade'),
  selectCity: document.getElementById('selectCity'),
  sliderLat: document.getElementById('sliderLat'),
  outLat: document.getElementById('outLat'),
  sliderDay: document.getElementById('sliderDay'),
  outDay: document.getElementById('outDay'),
  outZodiac: document.getElementById('outZodiac'),
  outEqTime: document.getElementById('outEqTime'),
  sliderTime: document.getElementById('sliderTime'),
  outTime: document.getElementById('outTime'),
  chkAutoSync: document.getElementById('chkAutoSync'),
  btnAlignSun: document.getElementById('btnAlignSun'),
  btnNow: document.getElementById('btnNow'),
  btnPlay: document.getElementById('btnPlay'),
  btnFlip: document.getElementById('btnFlip'),
  btnShowAll: document.getElementById('btnShowAll'),
  solarCurveCanvas: document.getElementById('solarCurveCanvas'),
  btnTowerQuick: document.getElementById('btnTowerQuick'),
  chkTowerMode: document.getElementById('chkTowerMode'),
  selectBuilding: document.getElementById('selectBuilding'),
  btnRandomTower: document.getElementById('btnRandomTower'),
  sliderTowerDist: document.getElementById('sliderTowerDist'),
  outTowerDist: document.getElementById('outTowerDist'),
  sliderEyeHeight: document.getElementById('sliderEyeHeight'),
  outEyeHeight: document.getElementById('outEyeHeight'),
  sliderAlidadeShadow: document.getElementById('sliderAlidadeShadow'),
  outAlidadeShadow: document.getElementById('outAlidadeShadow'),
  shadowReadoutBody: document.getElementById('shadowReadoutBody'),
  btnCheckTower: document.getElementById('btnCheckTower'),
  outTowerVerify: document.getElementById('outTowerVerify'),
};

// Popola il selettore delle città/timpani
LATITUDE_PRESETS.forEach((p) => {
  const opt = document.createElement('option');
  opt.value = p.id;
  opt.textContent = `${p.name} (${p.lat.toFixed(2)}° N)`;
  el.selectCity.appendChild(opt);
});
const customOpt = document.createElement('option');
customOpt.value = 'custom';
customOpt.textContent = 'Latitudine personalizzata';
el.selectCity.appendChild(customOpt);

// Inizializza la scena 3D
const scene3d = new Astrolabe3DScene(el.viewport, {
  onHoverPart(info) {
    if (!info) {
      el.inspectorBadge.innerHTML =
        'Trascina direttamente <strong>Rete</strong>, <strong>Regolo</strong> o <strong>Alidada</strong> in 3D · Ruota lo sfondo per orbitare';
      return;
    }
    el.inspectorBadge.textContent = info.label;
  },
  onSelectPart(info) {
    if (info.star) {
      appState.selectedStar = info.star;
      updateStarInspector();
    } else {
      appState.selectedStar = null;
      el.starInspectorBody.textContent = info.label;
    }
  },
  onComponentDrag(part, rad) {
    // Disattiva autoSync quando l'utente manipola manualmente un pezzo in 3D
    if (appState.autoSync) {
      appState.autoSync = false;
      el.chkAutoSync.checked = false;
    }
    if (part === 'rete') {
      // reteAngle = -LST_rad => LST_hours = (-rad / 2PI) * 24
      let lstH = ((-rad / (Math.PI * 2)) * 24) % 24;
      if (lstH < 0) lstH += 24;
      appState.reteLstHours = lstH;
      el.sliderRete.value = Math.round(lstH * 60);
      updateReteReadout();
      updateStarInspector();
    } else if (part === 'rule') {
      let deg = (rad * RAD2DEG) % 360;
      if (deg < 0) deg += 360;
      appState.ruleDeg = deg;
      el.sliderRule.value = deg.toFixed(1);
      updateRuleReadout();
    } else if (part === 'alidade') {
      // Mappa l'angolo dell'alidada sul quadrante 0°..90°
      let deg = Math.abs((rad * RAD2DEG) % 180);
      if (deg > 90) deg = 180 - deg;
      appState.alidadeDeg = deg;
      el.sliderAlidade.value = deg.toFixed(1);
      el.outAlidade.textContent = `${deg.toFixed(1)}°`;
      updateShadowSquareReadout();
    }
  },
});

// Esponi debug utile in console
window.ASTROLABIO3D = { appState, scene3d };

function updateReteReadout() {
  const deg = (appState.reteLstHours * 15) % 360;
  el.outRete.textContent = `${formatHours(appState.reteLstHours)} · ${deg.toFixed(0)}°`;
  el.valLst.textContent = formatHours(appState.reteLstHours);
}

function updateRuleReadout() {
  // Sul lembo: +Y (90°) = XII (12:00), senso orario = ore crescenti
  let solarH = (12 + (90 - appState.ruleDeg) / 15) % 24;
  if (solarH < 0) solarH += 24;
  el.outRule.textContent = `${formatHours(solarH)} · ${appState.ruleDeg.toFixed(0)}°`;
}

function updateStarInspector() {
  const s = appState.selectedStar;
  if (!s) return;
  const hourAngleH = appState.reteLstHours - s.raH;
  const { altDeg, azDeg } = horizontalCoords(appState.latDeg, s.dec, hourAngleH);
  const visibility = altDeg >= 0 ? 'Sopra l’orizzonte' : 'Sotto l’orizzonte';
  el.starInspectorBody.innerHTML =
    `<strong>${s.name}</strong> (${s.constellation}, Mag ${s.mag.toFixed(2)})<br>` +
    `RA ${formatHours(s.raH)} · Dec ${formatDegMin(s.dec)}<br>` +
    `Altezza: <strong>${altDeg.toFixed(1)}°</strong> · Azimut: <strong>${azDeg.toFixed(1)}°</strong> (${visibility})`;

  scene3d.setSightingStar(altDeg, s.name);
}

function alignInstrumentToSun() {
  const solarH = appState.solarMinutes / 60;
  const sun = solarPosition(appState.latDeg, appState.dayOfYear, solarH);

  // 1. Rete allineata al Tempo Siderale Locale (rotazione oraria = -LST)
  appState.reteLstHours = sun.lstHours;
  scene3d.setReteAngle(-(sun.lstHours / 24) * Math.PI * 2);
  el.sliderRete.value = Math.round(sun.lstHours * 60);
  updateReteReadout();

  // 2. Regolo allineato all'ora solare sul Lembo (+Y = 12:00, senso orario)
  let ruleDeg = (90 - (solarH - 12) * 15) % 360;
  if (ruleDeg < 0) ruleDeg += 360;
  appState.ruleDeg = ruleDeg;
  scene3d.setRuleAngle(ruleDeg * DEG2RAD);
  el.sliderRule.value = ruleDeg.toFixed(1);
  updateRuleReadout();

  // 3. Alidada sul dorso allineata all'altezza del Sole (0°..90°)
  const altClamped = Math.max(0, Math.min(90, sun.altDeg));
  appState.alidadeDeg = altClamped;
  scene3d.setAlidadeAngle(altClamped * DEG2RAD);
  el.sliderAlidade.value = altClamped.toFixed(1);
  el.outAlidade.textContent = `${altClamped.toFixed(1)}°`;
  updateShadowSquareReadout();
}

/**
 * Calcola Umbra Versa / Umbra Recta (scala 12) e l'altezza dell'edificio da D e angolo Alidada.
 */
function updateShadowSquareReadout() {
  const alphaDeg = Math.max(0.5, Math.min(89, appState.alidadeDeg));
  const alphaRad = alphaDeg * DEG2RAD;
  const D = appState.towerDistM;
  const h0 = appState.eyeHeightM;

  if (el.sliderAlidadeShadow) el.sliderAlidadeShadow.value = alphaDeg.toFixed(1);
  if (el.outAlidadeShadow) el.outAlidadeShadow.textContent = `${alphaDeg.toFixed(1)}°`;
  if (el.outTowerDist) el.outTowerDist.textContent = `${D} m`;
  if (el.outEyeHeight) el.outEyeHeight.textContent = `${h0.toFixed(2)} m`;

  if (!el.shadowReadoutBody) return;

  let scaleName, shadowVal, formulaHtml, calcHeight;
  if (alphaDeg <= 45) {
    scaleName = 'Umbra Versa';
    shadowVal = 12 * Math.tan(alphaRad);
    calcHeight = D * (shadowVal / 12) + h0;
    formulaHtml = `H = ${D} × (${shadowVal.toFixed(2)} / 12) + ${h0.toFixed(2)}`;
  } else {
    scaleName = 'Umbra Recta';
    shadowVal = 12 / Math.tan(alphaRad);
    calcHeight = D * (12 / shadowVal) + h0;
    formulaHtml = `H = ${D} × (12 / ${shadowVal.toFixed(2)}) + ${h0.toFixed(2)}`;
  }

  el.shadowReadoutBody.innerHTML =
    `Scala: <strong>${scaleName}</strong> · <strong>${shadowVal.toFixed(2)} / 12</strong> (tan α = ${Math.tan(alphaRad).toFixed(3)})<br>` +
    `Proporzione: ${formulaHtml}<br>` +
    `Altezza calcolata: <strong>${calcHeight.toFixed(1)} m</strong>`;
}

function setTowerMode(enabled) {
  appState.towerMode = enabled;
  if (el.chkTowerMode) el.chkTowerMode.checked = enabled;
  if (el.btnTowerQuick) el.btnTowerQuick.classList.toggle('btn-gold', enabled);

  scene3d.setTowerMode(enabled, appState.towerTrueHeightM, appState.towerDistM, appState.eyeHeightM);
  if (enabled) {
    appState.autoSync = false;
    el.chkAutoSync.checked = false;
    appState.isBack = true;
    appState.explodePct = 0;
    el.sliderExplode.value = 0;
    el.outExplode.textContent = '0%';
    scene3d.setExplode(0);
    scene3d.setCameraPreset('tower');
    // Attiva la tab Ombre
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'shadow'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.toggle('active', c.id === 'tab-shadow'));
  } else {
    scene3d.setCameraPreset('oblique');
  }
  if (el.outTowerVerify) el.outTowerVerify.textContent = '';
  updateShadowSquareReadout();
}

function updateSkyAndTelemetry() {
  const solarH = appState.solarMinutes / 60;
  const sun = solarPosition(appState.latDeg, appState.dayOfYear, solarH);

  // Aggiorna cursore del Sole sull'anello dell'eclittica della Rete
  scene3d.updateSunMarker(sun.eclLonDeg);

  // Telemetria
  el.valSunAlt.textContent = `${sun.altDeg.toFixed(1)}°`;
  el.valSunAz.textContent = `${sun.azDeg.toFixed(1)}°`;
  el.valSunDec.textContent = formatDegMin(sun.decDeg);
  el.outDay.textContent = dayOfYearToDateLabel(appState.dayOfYear);
  el.outTime.textContent = formatHours(solarH);
  el.outLat.textContent = `${formatDegMin(appState.latDeg)} N`;
  el.outZodiac.textContent = `${sun.sign.symbol} ${sun.sign.name} ${sun.degInSign.toFixed(1)}°`;
  el.outEqTime.textContent = `${sun.eqTimeMin >= 0 ? '+' : ''}${sun.eqTimeMin.toFixed(1)} min`;

  if (appState.autoSync) {
    alignInstrumentToSun();
  } else {
    el.valLst.textContent = formatHours(appState.reteLstHours);
  }

  // Aggiorna la stella 3D di traguardo con l'altezza reale del Sole (anche a 0° all'orizzonte o sotto)
  if (!appState.selectedStar) {
    scene3d.setSightingStar(sun.altDeg, 'Sole');
  }

  updateStarInspector();
  drawSolarCurve(solarH, sun.altDeg);
}

/**
 * Grafico 2D della curva dell'altezza solare nelle 24 ore.
 */
function drawSolarCurve(currentHour, currentAlt) {
  const canvas = el.solarCurveCanvas;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padL = 32;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.clearRect(0, 0, w, h);

  // Griglia (adatta al tema attivo)
  const styles = getComputedStyle(document.documentElement);
  const gridCol = styles.getPropertyValue('--canvas-grid').trim() || 'rgba(128,128,128,0.18)';
  const labelCol = styles.getPropertyValue('--text-muted').trim() || '#6c6255';
  const curveCol = styles.getPropertyValue('--accent').trim() || '#1e3a5f';

  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 1;
  [0, 30, 60, 90].forEach((alt) => {
    const y = padT + plotH * (1 - alt / 90);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    ctx.fillStyle = labelCol;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${alt}°`, padL - 5, y + 3);
  });

  [0, 6, 12, 18, 24].forEach((hr) => {
    const x = padL + (hr / 24) * plotW;
    ctx.fillStyle = labelCol;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${String(hr).padStart(2, '0')}h`, x, h - 6);
  });

  // Curva solare (solo sopra l'orizzonte)
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 96; i++) {
    const hr = (i / 96) * 24;
    const alt = solarPosition(appState.latDeg, appState.dayOfYear, hr).altDeg;
    const clamped = Math.max(0, alt);
    const x = padL + (hr / 24) * plotW;
    const y = padT + plotH * (1 - clamped / 90);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = curveCol;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Punto corrente
  const cx = padL + (currentHour / 24) * plotW;
  const cy = padT + plotH * (1 - Math.max(0, currentAlt) / 90);
  ctx.fillStyle = currentAlt >= 0 ? '#ffc83d' : '#64748b';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0c0f16';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// --- BINDING EVENTI UI ---

// Selettore tema estetico (Pergamena Veneta / Volta Celeste / Studio Noce)
document.querySelectorAll('[data-set-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const theme = btn.dataset.setTheme;
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('[data-set-theme]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene3d.setTheme(theme);
    updateSkyAndTelemetry();
  });
});
scene3d.setTheme('celeste');

// Tabs console
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// Preset Camera
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const cam = btn.dataset.cam;
    if (cam === 'exploded') {
      appState.explodePct = 100;
      el.sliderExplode.value = 100;
      el.outExplode.textContent = '100%';
      scene3d.setExplode(1);
    } else if (appState.explodePct > 0 && (cam === 'front' || cam === 'back')) {
      appState.explodePct = 0;
      el.sliderExplode.value = 0;
      el.outExplode.textContent = '0%';
      scene3d.setExplode(0);
    }
    if (cam === 'front') appState.isBack = false;
    if (cam === 'back') appState.isBack = true;
    scene3d.setCameraPreset(cam);
  });
});

// Flip Fronte / Retro
function toggleFlip() {
  appState.isBack = !appState.isBack;
  scene3d.setFlip(appState.isBack);
}
el.btnFlip.addEventListener('click', toggleFlip);

// Scorciatoie tastiera (F = Capovolgi, Spazio = Play/Pausa)
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'f' || e.key === 'F') {
    toggleFlip();
  } else if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  }
});

// Slider Vista Esplosa
el.sliderExplode.addEventListener('input', () => {
  appState.explodePct = Number(el.sliderExplode.value);
  el.outExplode.textContent = `${appState.explodePct}%`;
  scene3d.setExplode(appState.explodePct / 100);
});

// Slider Rete
el.sliderRete.addEventListener('input', () => {
  appState.autoSync = false;
  el.chkAutoSync.checked = false;
  appState.reteLstHours = Number(el.sliderRete.value) / 60;
  scene3d.setReteAngle(-(appState.reteLstHours / 24) * Math.PI * 2);
  updateReteReadout();
  updateStarInspector();
});

// Slider Regolo
el.sliderRule.addEventListener('input', () => {
  appState.autoSync = false;
  el.chkAutoSync.checked = false;
  appState.ruleDeg = Number(el.sliderRule.value);
  scene3d.setRuleAngle(appState.ruleDeg * DEG2RAD);
  updateRuleReadout();
});

// Slider Alidada
el.sliderAlidade.addEventListener('input', () => {
  appState.autoSync = false;
  el.chkAutoSync.checked = false;
  appState.alidadeDeg = Number(el.sliderAlidade.value);
  scene3d.setAlidadeAngle(appState.alidadeDeg * DEG2RAD);
  el.outAlidade.textContent = `${appState.alidadeDeg.toFixed(1)}°`;
  updateShadowSquareReadout();
});

// Controlli Quadrato delle Ombre / Misura Torre
const BUILDING_HEIGHTS = { treviso: 48, campanile: 32, palazzo: 19 };

el.btnTowerQuick.addEventListener('click', () => setTowerMode(!appState.towerMode));
el.chkTowerMode.addEventListener('change', () => setTowerMode(el.chkTowerMode.checked));

el.selectBuilding.addEventListener('change', () => {
  const val = el.selectBuilding.value;
  if (val === 'sfida') {
    appState.towerIsMystery = true;
    appState.towerTrueHeightM = Math.round(14 + Math.random() * 48);
  } else {
    appState.towerIsMystery = false;
    appState.towerTrueHeightM = BUILDING_HEIGHTS[val] || 32;
  }
  if (appState.towerMode) {
    scene3d.setTowerMode(true, appState.towerTrueHeightM, appState.towerDistM, appState.eyeHeightM);
  }
  el.outTowerVerify.textContent = '';
  updateShadowSquareReadout();
});

el.btnRandomTower.addEventListener('click', () => {
  el.selectBuilding.value = 'sfida';
  appState.towerIsMystery = true;
  appState.towerTrueHeightM = Math.round(14 + Math.random() * 48);
  appState.towerDistM = Math.round(25 + Math.random() * 55);
  el.sliderTowerDist.value = appState.towerDistM;
  if (!appState.towerMode) setTowerMode(true);
  else scene3d.setTowerMode(true, appState.towerTrueHeightM, appState.towerDistM, appState.eyeHeightM);
  el.outTowerVerify.textContent = 'Nuova torre generata: mira la cima!';
  updateShadowSquareReadout();
});

el.sliderTowerDist.addEventListener('input', () => {
  appState.towerDistM = Number(el.sliderTowerDist.value);
  if (appState.towerMode) {
    scene3d.setTowerMode(true, appState.towerTrueHeightM, appState.towerDistM, appState.eyeHeightM);
  }
  updateShadowSquareReadout();
});

el.sliderEyeHeight.addEventListener('input', () => {
  appState.eyeHeightM = Number(el.sliderEyeHeight.value);
  if (appState.towerMode) {
    scene3d.setTowerMode(true, appState.towerTrueHeightM, appState.towerDistM, appState.eyeHeightM);
  }
  updateShadowSquareReadout();
});

el.sliderAlidadeShadow.addEventListener('input', () => {
  appState.autoSync = false;
  el.chkAutoSync.checked = false;
  appState.alidadeDeg = Number(el.sliderAlidadeShadow.value);
  scene3d.setAlidadeAngle(appState.alidadeDeg * DEG2RAD);
  el.sliderAlidade.value = appState.alidadeDeg.toFixed(1);
  el.outAlidade.textContent = `${appState.alidadeDeg.toFixed(1)}°`;
  updateShadowSquareReadout();
});

el.btnCheckTower.addEventListener('click', () => {
  const calcH = appState.towerDistM * Math.tan(appState.alidadeDeg * DEG2RAD) + appState.eyeHeightM;
  const err = Math.abs(calcH - appState.towerTrueHeightM);
  const verdict = err <= 1.2 ? 'Centrata!' : err <= 3.0 ? 'Molto vicino!' : 'Regola meglio l’Alidada';
  el.outTowerVerify.textContent = `${verdict} Reale: ${appState.towerTrueHeightM} m (scarto ${err.toFixed(1)} m)`;
});

// Città / Latitudine (Timpano dinamico)
el.selectCity.addEventListener('change', () => {
  const preset = LATITUDE_PRESETS.find((p) => p.id === el.selectCity.value);
  if (!preset) return;
  appState.latDeg = preset.lat;
  appState.cityName = preset.name;
  el.sliderLat.value = preset.lat;
  scene3d.updateTympan(appState.latDeg, appState.cityName);
  updateSkyAndTelemetry();
});

el.sliderLat.addEventListener('input', () => {
  appState.latDeg = Number(el.sliderLat.value);
  appState.cityName = '';
  el.selectCity.value = 'custom';
  scene3d.updateTympan(appState.latDeg, '');
  updateSkyAndTelemetry();
});

// Data e Ora
el.sliderDay.addEventListener('input', () => {
  appState.dayOfYear = Number(el.sliderDay.value);
  updateSkyAndTelemetry();
});

el.sliderTime.addEventListener('input', () => {
  appState.solarMinutes = Number(el.sliderTime.value);
  updateSkyAndTelemetry();
});

el.chkAutoSync.addEventListener('change', () => {
  appState.autoSync = el.chkAutoSync.checked;
  if (appState.autoSync) alignInstrumentToSun();
});

// Pulsanti Header
el.btnAlignSun.addEventListener('click', () => {
  appState.selectedStar = null;
  alignInstrumentToSun();
  updateSkyAndTelemetry();
});

el.btnNow.addEventListener('click', () => {
  const now = new Date();
  appState.dayOfYear = dateToDayOfYear(now);
  appState.solarMinutes = now.getHours() * 60 + now.getMinutes();
  el.sliderDay.value = appState.dayOfYear;
  el.sliderTime.value = appState.solarMinutes;
  appState.autoSync = true;
  el.chkAutoSync.checked = true;
  updateSkyAndTelemetry();
});

let playTimer = null;
function togglePlay() {
  appState.playing = !appState.playing;
  el.btnPlay.textContent = appState.playing ? '⏸ Pausa' : '▶ Anima Giorno';
  if (appState.playing) {
    appState.autoSync = true;
    el.chkAutoSync.checked = true;
    playTimer = setInterval(() => {
      appState.solarMinutes = (appState.solarMinutes + 3) % 1440;
      el.sliderTime.value = appState.solarMinutes;
      updateSkyAndTelemetry();
    }, 40);
  } else if (playTimer) {
    clearInterval(playTimer);
    playTimer = null;
  }
}
el.btnPlay.addEventListener('click', togglePlay);

// Visibilità singoli strati
document.querySelectorAll('[data-layer]').forEach((chk) => {
  chk.addEventListener('change', () => {
    scene3d.setPartVisibility(chk.dataset.layer, chk.checked);
  });
});

el.btnShowAll.addEventListener('click', () => {
  document.querySelectorAll('[data-layer]').forEach((chk) => {
    chk.checked = true;
    scene3d.setPartVisibility(chk.dataset.layer, true);
  });
});

// Avvio iniziale
updateSkyAndTelemetry();
updateShadowSquareReadout();
