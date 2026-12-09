'use strict';
/**
 * phev.js - a plug-in hybrid's own values (330e, 530e, X5 45e ...) as idv7lol catalog ids.
 *
 * Two sources, both read-only:
 *
 *  1. Fields the car sends by itself over SOME/IP (passive; nothing is asked of any unit):
 *     - FES.statusFESVehicleDynamicSwitchHMI: the eDrive mode (PHEV_HYBRID_..., PHEV_ELECTRIC_...);
 *     - Efficiencytainment2.statusBatteryTemperature: the HV battery's temperature;
 *     - LSCDataSink.statusHighVoltageStorage: the HV battery's voltage;
 *     - KombiIF.displayRangeElectricVehicle: the electric range the cluster itself shows.
 *     Names, members and scalings as cauliflowermossgrape/idrive7-apps (MIT) reads them on an X5 45e
 *     (apps/edrive/main.js, app.json config.scaling.batteryTemp) and as eroobeeroo's catalog notes
 *     give the electric range; NOT yet checked on a 330e.
 *
 *  2. The battery's charge (SOC) and power, which the car sends on no field: they are read from the
 *     battery's control unit over UDS, and that is the eDrive app's job (cauliflowermossgrape/idrive7-apps).
 *     idv7lol does not ask the unit itself: it reads the file eDrive shares with other apps
 *     (/tmp/mgu-edrive.json) and, while the car is on, says it wants the values
 *     (/tmp/mgu-edrive-wanted.json). eDrive stops reading when the car is locked and left, so the car
 *     can sleep; without eDrive installed the values stay empty (themes show dashes).
 *
 * Sign of the power: + the battery gives power (driving), - it takes it (recuperation, charging),
 * measured at the battery: not the power at the wheels and not the engine's.
 *
 * Node 8: CommonJS, ES2017, builtins only.
 */
const fs = require('fs');

const SHARED = '/tmp/mgu-edrive.json';
const WANTED = '/tmp/mgu-edrive-wanted.json';
/** A charge older than this in eDrive's file is no charge (its background read runs every 10 s). */
const SOC_MAX_AGE_MS = 25000;
/** A power older than this is no power (eDrive writes it four times a second while asked). */
const POWER_MAX_AGE_MS = 2000;

const isNum = (v) => typeof v === 'number' && isFinite(v);

/**
 * The eDrive mode from FES.statusFESVehicleDynamicSwitchHMI.actualValueModeDrivingExperience, by name or
 * wire number (numbers as idrive7-apps' apps/edrive/batterycontrol.js lists them), to the catalog's
 * hybrid.mode enum. null for a mode that is not a plug-in hybrid's.
 */
const HYBRID_MODE_BY_KEY = {
  PHEV_SPORT_STANDARD: 'SPORT',
  PHEV_SPORT_INDIVIDUAL: 'SPORT',
  PHEV_SPORT_PLUS: 'SPORT',
  PHEV_HYBRID_STANDARD: 'HYBRID',
  PHEV_HYBRID_ECO: 'HYBRID',
  PHEV_HYBRID_COMFORT: 'HYBRID',
  PHEV_ELECTRIC_STANDARD: 'ELECTRIC',
  PHEV_ELECTRIC_INDIVIDUAL: 'ELECTRIC',
  PHEV_BATTERYCONTROL: 'BATTERY_CONTROL',
  15: 'SPORT',
  16: 'SPORT',
  17: 'HYBRID',
  18: 'HYBRID',
  19: 'HYBRID',
  20: 'ELECTRIC',
  21: 'ELECTRIC',
  22: 'BATTERY_CONTROL',
  23: 'SPORT',
};

function hybridModeOf(raw) {
  const v =
    raw && typeof raw === 'object' && raw.actualValueModeDrivingExperience !== undefined
      ? raw.actualValueModeDrivingExperience
      : raw;
  if (typeof v !== 'number' && typeof v !== 'string') return null;
  const key = typeof v === 'string' ? v.toUpperCase() : v;
  return Object.prototype.hasOwnProperty.call(HYBRID_MODE_BY_KEY, key)
    ? HYBRID_MODE_BY_KEY[key]
    : null;
}

/** The first object in v (itself, or in a list or one level down) that has `key`. */
function entryWith(v, key) {
  if (!v || typeof v !== 'object') return null;
  if (Object.prototype.hasOwnProperty.call(v, key)) return v;
  const list = Array.isArray(v) ? v : Object.keys(v).map((k) => v[k]);
  for (const e of list) {
    if (e && typeof e === 'object') {
      if (Object.prototype.hasOwnProperty.call(e, key)) return e;
      if (Array.isArray(e)) {
        const d = entryWith(e, key);
        if (d) return d;
      }
    }
  }
  return null;
}

/**
 * Efficiencytainment2.statusBatteryTemperature: actualValueTemperatureHighVoltageStorage, raw - 50 °C,
 * 255 no value; outside -30 to 70 °C no value (as idrive7-apps' eDrive takes it).
 */
function hvBatteryTempOf(raw) {
  const e = entryWith(raw, 'actualValueTemperatureHighVoltageStorage');
  const r = e ? e.actualValueTemperatureHighVoltageStorage : raw;
  if (!isNum(r) || r === 255) return null;
  const c = r - 50;
  return c > -30 && c < 70 ? c : null;
}

/**
 * LSCDataSink.statusHighVoltageStorage: actualValueVoltageHighVoltageStorage, volts, or tenths of a volt
 * (as the X5 45e sends it: more than 1500); outside 150-500 V no value.
 */
function hvVoltageOf(raw) {
  const e = entryWith(raw, 'actualValueVoltageHighVoltageStorage');
  const x = e ? e.actualValueVoltageHighVoltageStorage : raw;
  if (!isNum(x)) return null;
  const v = x > 1500 ? x / 10 : x;
  return v > 150 && v < 500 ? v : null;
}

/**
 * KombiIF.displayRangeElectricVehicle: the electric range the cluster shows, in the cluster's distance
 * unit (miles on a car set to miles), here always km. 0xFFFE and above: no value.
 */
function electricRangeOf(raw, miles) {
  const e = entryWith(raw, 'displayRangeElectricVehicle');
  const n = e ? e.displayRangeElectricVehicle : raw;
  if (!isNum(n) || n < 0 || n >= 0xfffe) return null;
  return miles ? n * 1.609344 : n;
}

/**
 * eDrive's shared file, read at `now`: { soc, kw } each a number or null. A file that is too old, or
 * written in the future (the clock was set), gives null for that value: an old value is not shown as
 * a live one.
 */
function parseShared(text, now) {
  let o;
  try {
    o = JSON.parse(text);
  } catch (_e) {
    return { soc: null, kw: null, t: null };
  }
  if (!o || typeof o !== 'object' || !isNum(o.t)) return { soc: null, kw: null, t: null };
  const age = now - o.t;
  if (age < -1000) return { soc: null, kw: null, t: o.t };
  const soc = isNum(o.soc) && o.soc >= 0 && o.soc <= 100 && age <= SOC_MAX_AGE_MS ? o.soc : null;
  const kw = isNum(o.kw) && Math.abs(o.kw) < 1000 && age <= POWER_MAX_AGE_MS ? o.kw : null;
  return { soc, kw, t: o.t };
}

/**
 * The link to eDrive: tick(now, on) once a second. While `on` (the car is switched on, live data, no
 * demo) it renews the wanted file and reads the shared one; off, it stops asking, so eDrive stops
 * reading the battery unit. deps: { fs, wants() -> { soc, power } } (tests).
 */
class EDriveLink {
  constructor(store, log, deps) {
    const d = deps || {};
    this.store = store;
    this.log = log;
    this.fs = d.fs || fs;
    this.wants = d.wants || (() => ({ soc: true, power: true }));
    this.seen = false; // eDrive's file has been read once
    this.lastSoc = null;
  }
  tick(now, on) {
    if (!on) return;
    const w = this.wants() || {};
    if (w.soc || w.power) {
      try {
        const out = JSON.stringify({ t: now, soc: !!w.soc, power: !!w.power, app: 'idv7lol' });
        this.fs.writeFileSync(WANTED + '.tmp', out, { mode: 0o644 });
        this.fs.renameSync(WANTED + '.tmp', WANTED);
      } catch (_e) {
        /* /tmp not writable: nothing asked, nothing shown */
      }
    }
    let text;
    try {
      text = this.fs.readFileSync(SHARED, 'utf8');
    } catch (_e) {
      return; // eDrive not installed or not run yet
    }
    const s = parseShared(text, now);
    if (!this.seen && s.t !== null) {
      this.seen = true;
      if (this.log)
        this.log.info('phev: reading the charge and power eDrive shares (' + SHARED + ')');
    }
    if (s.soc !== null) this.store.set('hybrid.battery.soc', s.soc, now);
    else this.store.invalidate('hybrid.battery.soc');
    if (s.kw !== null) this.store.set('hybrid.battery.power', s.kw, now);
    else this.store.invalidate('hybrid.battery.power');
  }
}

module.exports = {
  SHARED,
  WANTED,
  SOC_MAX_AGE_MS,
  POWER_MAX_AGE_MS,
  hybridModeOf,
  hvBatteryTempOf,
  hvVoltageOf,
  electricRangeOf,
  parseShared,
  EDriveLink,
};
