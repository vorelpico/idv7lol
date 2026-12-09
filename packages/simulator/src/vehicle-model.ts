import type { DriveMode } from '@idv7lol/theme-schema';

/**
 * Simple vehicle model, not a physics engine. It only has to produce
 * plausible, smooth signals for previewing clusters.
 * Everything is in catalog units (km/h, rpm, °C, bar, %, litres).
 */

export type GearMode = 'D' | 'S' | 'M';
export type GearPosition = 'P' | 'R' | 'N' | 'D';
/** A plug-in hybrid's eDrive mode, as the catalog's hybrid.mode names it. */
export type HybridMode = 'HYBRID' | 'ELECTRIC' | 'SPORT' | 'BATTERY_CONTROL';

/**
 * A plug-in hybrid's drivetrain for the simulator. Illustrative numbers that make a preview behave
 * like such a car (the engine stops and starts, the battery drains and recuperates); they are NOT
 * measured data of any car and must not be shown as such.
 */
export interface PhevParams {
  /** Battery energy between 0 and 100 % of the displayed charge, kWh. */
  batteryKwh: number;
  /** Electric drive power at full throttle, kW (at the battery). */
  electricKw: number;
  /** Most recuperation, kW (at the battery). */
  recupKw: number;
  /** Electric mode: the engine starts above this speed, km/h. */
  electricMaxKmh: number;
  /** Hybrid mode: the engine starts above this speed, km/h. */
  hybridEvMaxKmh: number;
  /** Hybrid mode: the engine starts above this throttle, 0..1. */
  hybridEvMaxThrottle: number;
  /** Below this charge the engine runs in every mode, %. */
  minSoc: number;
  /** Electric range on a full battery, km (for the simulated range only). */
  rangeFullKm: number;
  /** AC charging power, kW. */
  chargeKw: number;
  /** On-board draw with the car on (12 V, pumps, climate), kW. */
  auxKw: number;
}

/**
 * Simulator values for a BMW 330e G20/G21 preview. Tank and battery as the project's brief assumes
 * them (to be checked against the car's papers); the rest is illustrative.
 */
export const PHEV_330E: PhevParams = {
  // (idrive7-apps' eDrive README gives 12 kWh as the battery's size; less of it is usable)
  batteryKwh: 10.5,
  electricKw: 80,
  recupKw: 50,
  electricMaxKmh: 140,
  hybridEvMaxKmh: 110,
  hybridEvMaxThrottle: 0.6,
  minSoc: 6,
  rangeFullKm: 55,
  chargeKw: 3.6,
  auxKw: 0.6,
};

/** Vehicle parameters for a 330e preview: four-cylinder turbo, 8-speed, 40 l tank (unverified). */
export const PARAMS_330E: Partial<VehicleParams> = {
  redlineRpm: 6500,
  coldRedlineRpm: 4500,
  tankLitres: 40,
  topSpeed: 230,
  peakBoost: 1.2,
  phev: PHEV_330E,
};

export interface VehicleParams {
  /** Idle speed, rpm. */
  idleRpm: number;
  /** Rev limiter, rpm. */
  redlineRpm: number;
  /** Rev limiter while the oil is cold. */
  coldRedlineRpm: number;
  /** Speed in km/h per 1000 rpm for each forward gear (1-based). */
  kmhPer1000Rpm: number[];
  /** Peak acceleration at full throttle in 1st gear, km/h per second. */
  peakAccel: number;
  /** Deceleration at full brake, km/h per second. */
  brakeDecel: number;
  /** Coast-down deceleration at 100 km/h, km/h per second. */
  dragAt100: number;
  /** Top speed, km/h. */
  topSpeed: number;
  /** Fuel tank, litres. */
  tankLitres: number;
  /** Litres per hour at idle and at full load. */
  idleLph: number;
  fullLoadLph: number;
  /** Has a turbocharger (boost signal). */
  turbo: boolean;
  /** Peak boost, bar. */
  peakBoost: number;
  /** Has a traction battery. */
  hybrid: boolean;
  /** A plug-in hybrid drivetrain (engine stops and starts, battery drains and charges); null: none. */
  phev: PhevParams | null;
  /** Mass-like time constant for engine speed changes, seconds. */
  rpmTau: number;
}

export const DEFAULT_PARAMS: VehicleParams = {
  idleRpm: 750,
  redlineRpm: 7000,
  coldRedlineRpm: 4500,
  kmhPer1000Rpm: [8.5, 14.5, 21.5, 29, 37, 46, 56, 68],
  peakAccel: 22,
  brakeDecel: 35,
  dragAt100: 2.2,
  topSpeed: 250,
  tankLitres: 59,
  idleLph: 0.8,
  fullLoadLph: 45,
  turbo: true,
  peakBoost: 1.4,
  hybrid: false,
  phev: null,
  rpmTau: 0.12,
};

export interface VehicleInputs {
  /** Ignition / running. */
  ignition: boolean;
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  gearPosition: GearPosition;
  gearMode: GearMode;
  /** Gear requested in manual mode, 1-based. */
  manualGear: number;
  driveMode: DriveMode;
  turnLeft: boolean;
  turnRight: boolean;
  highBeam: boolean;
  lowBeam: boolean;
  handbrake: boolean;
  cruiseSpeed: number;
  outsideTemp: number;
  /** Plug-in hybrid: the eDrive mode (the simulator's car; changing it changes no real car). */
  hybridMode: HybridMode;
  /** Plug-in hybrid: the charging cable is in and charging (only at a standstill in P). */
  charging: boolean;
}

export const DEFAULT_INPUTS: VehicleInputs = {
  ignition: true,
  throttle: 0,
  brake: 0,
  gearPosition: 'D',
  gearMode: 'D',
  manualGear: 1,
  driveMode: 'COMFORT',
  turnLeft: false,
  turnRight: false,
  highBeam: false,
  lowBeam: true,
  handbrake: false,
  cruiseSpeed: 0,
  outsideTemp: 18,
  hybridMode: 'HYBRID',
  charging: false,
};

export interface VehicleState {
  speed: number;
  rpm: number;
  /** Engaged forward gear, 1-based (0 when in P/N/R). */
  gear: number;
  coolantTemp: number;
  oilTemp: number;
  transmissionTemp: number;
  intakeTemp: number;
  fuelLitres: number;
  boost: number;
  batteryVoltage: number;
  odometerKm: number;
  tripKm: number;
  /** Litres consumed on the trip (for averages). */
  tripLitres: number;
  instantConsumption: number;
  accelLon: number;
  accelLat: number;
  steeringAngle: number;
  hybridSoc: number;
  /** Battery power, kW: + the battery gives power, - it takes it (recuperation, charging). */
  hybridPower: number;
  /** The combustion engine runs (always while on, without a plug-in hybrid drivetrain). */
  engineOn: boolean;
  /** Plug-in hybrid: when the engine last started or stopped (for its minimum on time). */
  engineSwitchAt: number;
  /** Seconds since the model started. */
  time: number;
  /** Turn-signal lamp phase (true = lit). */
  blinkPhase: boolean;
  /** Last shift time, for shift animation triggers. */
  lastShiftAt: number;
}

export function initialState(params: VehicleParams, cold = true): VehicleState {
  return {
    speed: 0,
    rpm: params.idleRpm,
    gear: 1,
    coolantTemp: cold ? 18 : 90,
    oilTemp: cold ? 18 : 95,
    transmissionTemp: cold ? 18 : 70,
    intakeTemp: 22,
    fuelLitres: params.tankLitres * 0.62,
    boost: 0,
    batteryVoltage: 14.2,
    odometerKm: 48213,
    tripKm: 0,
    tripLitres: 0,
    instantConsumption: 0,
    accelLon: 0,
    accelLat: 0,
    steeringAngle: 0,
    hybridSoc: 68,
    hybridPower: 0,
    engineOn: !params.phev,
    engineSwitchAt: -100,
    time: 0,
    blinkPhase: false,
    lastShiftAt: -10,
  };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const approach = (cur: number, target: number, tau: number, dt: number) =>
  tau <= 0 ? target : cur + (target - cur) * (1 - Math.exp(-dt / tau));

export class VehicleModel {
  params: VehicleParams;
  inputs: VehicleInputs;
  state: VehicleState;

  constructor(params: Partial<VehicleParams> = {}, cold = true) {
    this.params = { ...DEFAULT_PARAMS, ...params };
    this.inputs = { ...DEFAULT_INPUTS };
    this.state = initialState(this.params, cold);
  }

  reset(cold = true): void {
    this.state = initialState(this.params, cold);
  }

  get redline(): number {
    const p = this.params;
    const warm = clamp((this.state.oilTemp - 40) / 40, 0, 1);
    return p.coldRedlineRpm + (p.redlineRpm - p.coldRedlineRpm) * warm;
  }

  /** Advance the model by dt seconds. */
  step(dt: number): void {
    if (dt <= 0) return;
    const p = this.params;
    const s = this.state;
    const i = this.inputs;
    s.time += dt;

    const sportMode =
      i.driveMode === 'SPORT' || i.driveMode === 'SPORT_PLUS' || i.driveMode === 'TRACK';
    const throttle = clamp(i.throttle, 0, 1);
    const brake = clamp(i.brake, 0, 1);
    const moving = i.gearPosition === 'D' || i.gearPosition === 'R';

    if (!i.ignition) {
      // ignition off: everything winds down (a plug-in hybrid may charge meanwhile)
      s.engineOn = false;
      if (p.phev) this.stepPhevBattery(p.phev, 0, 0, false, dt);
      s.rpm = approach(s.rpm, 0, 0.6, dt);
      s.speed = Math.max(
        0,
        s.speed - (p.dragAt100 * (s.speed / 100) + brake * p.brakeDecel + 1) * dt,
      );
      s.boost = approach(s.boost, 0, 0.3, dt);
      this.cool(dt);
      s.batteryVoltage = approach(s.batteryVoltage, 12.4, 5, dt);
      s.accelLon = 0;
      return;
    }

    // --- Gear selection
    const gears = p.kmhPer1000Rpm.length;
    if (!moving) {
      s.gear = 0;
    } else {
      if (i.gearMode === 'M') {
        const g = clamp(Math.round(i.manualGear), 1, gears);
        if (g !== s.gear) {
          s.gear = g;
          s.lastShiftAt = s.time;
        }
      } else {
        if (s.gear === 0) s.gear = 1;
        const rpmNow = this.rpmForSpeed(s.speed, s.gear);
        const up = sportMode || i.gearMode === 'S' ? this.redline * 0.95 : 2200 + throttle * 3300;
        const down = sportMode || i.gearMode === 'S' ? 3200 : 1300 + throttle * 1200;
        if (rpmNow > up && s.gear < gears && s.time - s.lastShiftAt > 0.5) {
          s.gear += 1;
          s.lastShiftAt = s.time;
        } else if (rpmNow < down && s.gear > 1 && s.time - s.lastShiftAt > 0.4) {
          s.gear -= 1;
          s.lastShiftAt = s.time;
        }
      }
    }

    // --- Plug-in hybrid: does the engine run?
    if (p.phev) {
      const want = this.phevEngineWanted(p.phev, throttle, moving);
      // a started engine runs at least 8 s, a stopped one stays off 3 s (no hunting)
      const hold = s.engineOn ? 8 : 3;
      if (want !== s.engineOn && s.time - s.engineSwitchAt > hold) {
        s.engineOn = want;
        s.engineSwitchAt = s.time;
      }
    } else {
      s.engineOn = true;
    }

    // --- Engine speed target
    const limiter = this.redline;
    let rpmTarget: number;
    if (!s.engineOn) {
      rpmTarget = 0;
    } else if (!moving || s.speed < 3) {
      rpmTarget = p.idleRpm + throttle * (limiter - p.idleRpm);
      if (moving && throttle > 0 && s.speed < 3) rpmTarget = Math.max(rpmTarget, 1400);
    } else {
      rpmTarget = this.rpmForSpeed(s.speed, Math.max(1, s.gear));
      if (rpmTarget > limiter) rpmTarget = limiter - 40 + Math.sin(s.time * 50) * 40; // bouncing off the limiter
    }
    s.rpm = approach(s.rpm, rpmTarget, s.engineOn ? p.rpmTau : 0.4, dt);
    if (!s.engineOn && s.rpm < 50) s.rpm = 0;

    // --- Longitudinal dynamics
    let accel = 0;
    if (moving && throttle > 0 && !s.engineOn && p.phev) {
      // electric only: the motor's torque, the same from standstill, fading with speed
      const fade = clamp(1 - s.speed / (p.phev.electricMaxKmh * 1.3), 0.15, 1);
      accel += p.peakAccel * 0.6 * throttle * fade;
      if (i.gearPosition === 'R') accel *= 0.5;
    } else if (moving && throttle > 0 && s.rpm < limiter - 20) {
      // Torque curve: strong mid-range, tapering at the top; weaker in high gears.
      const rpmNorm = clamp(s.rpm / p.redlineRpm, 0, 1);
      const torque = 0.55 + 0.45 * Math.sin(Math.PI * clamp(rpmNorm * 1.1, 0, 1));
      const gearFactor = 1 / Math.pow(1.45, Math.max(0, s.gear - 1));
      const sportBoost = sportMode ? 1.08 : 1;
      accel += p.peakAccel * throttle * torque * gearFactor * sportBoost;
      if (i.gearPosition === 'R') accel *= 0.5;
    }
    const drag = p.dragAt100 * Math.pow(s.speed / 100, 2) + (s.speed > 0 ? 0.6 : 0);
    accel -= drag;
    accel -= brake * p.brakeDecel;
    if (i.handbrake && s.speed < 5) accel -= 10;
    if (i.cruiseSpeed > 0 && throttle === 0 && brake === 0 && moving) {
      const err = i.cruiseSpeed - s.speed;
      accel += clamp(err * 0.8, -4, 6);
    }
    const prevSpeed = s.speed;
    s.speed = clamp(s.speed + accel * dt, 0, p.topSpeed);
    if (s.speed <= 0 && accel < 0) s.speed = 0;
    s.accelLon = (s.speed - prevSpeed) / 3.6 / dt / 9.80665;
    s.accelLat = approach(s.accelLat, (s.steeringAngle / 90) * (s.speed / 100) * 0.8, 0.3, dt);

    // --- Distance and fuel
    const km = (s.speed / 3600) * dt;
    s.odometerKm += km;
    s.tripKm += km;
    const load = s.engineOn ? clamp(throttle * 0.8 + (s.rpm / p.redlineRpm) * 0.2, 0, 1) : 0;
    const lph = s.engineOn
      ? p.idleLph + (p.fullLoadLph - p.idleLph) * load * (s.speed > 2 ? 1 : 0.4)
      : 0;
    const litres = (lph / 3600) * dt;
    s.fuelLitres = Math.max(0, s.fuelLitres - litres);
    s.tripLitres += litres;
    const instant = s.speed > 5 ? (lph / s.speed) * 100 : 0;
    s.instantConsumption = approach(s.instantConsumption, clamp(instant, 0, 60), 0.5, dt);

    // --- Boost
    if (p.turbo && !s.engineOn) {
      s.boost = approach(s.boost, 0, 0.3, dt);
    } else if (p.turbo) {
      const spool = clamp((s.rpm - 1500) / 2000, 0, 1);
      const target =
        throttle > 0.1
          ? -0.3 + (p.peakBoost + 0.3) * throttle * spool
          : -0.6 + 0.4 * (s.rpm / p.redlineRpm);
      s.boost = approach(s.boost, target, throttle > 0.1 ? 0.35 : 0.15, dt);
    } else {
      s.boost = 0;
    }

    // --- Thermals
    if (!s.engineOn) this.cool(dt);
    const heat = 0.3 + load * 1.2 + (s.speed > 2 ? 0.2 : 0);
    if (s.engineOn) {
      s.coolantTemp = approach(s.coolantTemp, 88 + load * 8, 90 / heat, dt);
      s.oilTemp = approach(s.oilTemp, 92 + load * 28 - (s.speed > 120 ? 4 : 0), 220 / heat, dt);
    }
    s.transmissionTemp = approach(
      s.transmissionTemp,
      s.engineOn ? 70 + load * 25 : 55,
      260 / heat,
      dt,
    );
    s.intakeTemp = approach(s.intakeTemp, i.outsideTemp + 6 + Math.max(0, s.boost) * 18, 8, dt);
    // a plug-in hybrid's DC/DC keeps the 12 V up with the engine off
    const charging12 = s.rpm > 400 || !!p.phev;
    s.batteryVoltage = approach(s.batteryVoltage, charging12 ? 14.3 - load * 0.3 : 12.3, 2, dt);

    // --- Hybrid
    if (p.phev) {
      this.stepPhevBattery(p.phev, throttle, brake, moving, dt);
    } else if (p.hybrid) {
      const power =
        throttle > 0.05 ? throttle * 80 : brake > 0.05 ? -brake * 60 : s.speed > 2 ? -6 : 0;
      s.hybridPower = approach(s.hybridPower, power, 0.4, dt);
      s.hybridSoc = clamp(s.hybridSoc - (s.hybridPower / 3600) * dt * 7, 0, 100);
    }

    // --- Lamps
    s.blinkPhase = Math.floor(s.time / 0.4) % 2 === 0;
  }

  /** Plug-in hybrid: whether the engine should run now. */
  private phevEngineWanted(ph: PhevParams, throttle: number, moving: boolean): boolean {
    const s = this.state;
    const mode = this.inputs.hybridMode;
    if (s.hybridSoc <= ph.minSoc) return true;
    if (mode === 'SPORT') return true;
    if (mode === 'BATTERY_CONTROL') return moving && s.speed > 5;
    if (mode === 'ELECTRIC') return s.speed > ph.electricMaxKmh || throttle > 0.95;
    // HYBRID
    return s.speed > ph.hybridEvMaxKmh || throttle > ph.hybridEvMaxThrottle;
  }

  /** Plug-in hybrid: battery power (+ out, - in) and charge for this step. */
  private stepPhevBattery(
    ph: PhevParams,
    throttle: number,
    brake: number,
    moving: boolean,
    dt: number,
  ): void {
    const s = this.state;
    const i = this.inputs;
    let kw: number;
    if (i.charging && s.speed < 1 && i.gearPosition === 'P') {
      kw = s.hybridSoc < 100 ? -ph.chargeKw : 0;
    } else if (!i.ignition) {
      kw = 0;
    } else if (brake > 0.05 && s.speed > 3) {
      kw = -ph.recupKw * brake * clamp(s.speed / 30, 0, 1);
    } else if (moving && throttle < 0.02 && s.speed > 10) {
      kw = -Math.min(8, s.speed * 0.08); // coasting: light recuperation
    } else if (!s.engineOn && moving) {
      kw = ph.electricKw * throttle + ph.auxKw;
    } else if (s.engineOn && i.hybridMode === 'BATTERY_CONTROL') {
      kw = -6; // the engine charges the battery
    } else if (s.engineOn && throttle > 0.8) {
      kw = ph.electricKw * 0.5 * throttle; // electric boost with the engine
    } else {
      kw = ph.auxKw;
    }
    s.hybridPower = approach(s.hybridPower, kw, 0.4, dt);
    s.hybridSoc = clamp(s.hybridSoc - ((s.hybridPower * dt) / 3600 / ph.batteryKwh) * 100, 0, 100);
  }

  /** Plug-in hybrid: the simulated electric range at this charge, km. */
  electricRangeKm(): number {
    const ph = this.params.phev;
    if (!ph) return Math.round(this.state.hybridSoc * 0.45);
    const usable = Math.max(0, this.state.hybridSoc - ph.minSoc) / (100 - ph.minSoc);
    return usable * ph.rangeFullKm;
  }

  private cool(dt: number): void {
    const s = this.state;
    const amb = this.inputs.outsideTemp;
    s.coolantTemp = approach(s.coolantTemp, amb, 900, dt);
    s.oilTemp = approach(s.oilTemp, amb, 1500, dt);
    s.transmissionTemp = approach(s.transmissionTemp, amb, 1800, dt);
    s.intakeTemp = approach(s.intakeTemp, amb, 60, dt);
  }

  rpmForSpeed(kmh: number, gear: number): number {
    const ratio = this.params.kmhPer1000Rpm[clamp(gear, 1, this.params.kmhPer1000Rpm.length) - 1]!;
    return Math.max(this.params.idleRpm, (kmh / ratio) * 1000);
  }

  /** Gear string as the factory cluster would show it. */
  gearLabel(): string {
    const i = this.inputs;
    if (i.gearPosition !== 'D') return i.gearPosition;
    // The factory cluster shows "D" in Drive and the engaged gear in Sport/Manual.
    if (i.gearMode === 'D') return 'D';
    return String(Math.max(1, this.state.gear));
  }

  fuelPercent(): number {
    return (this.state.fuelLitres / this.params.tankLitres) * 100;
  }

  rangeKm(): number {
    const avg = this.state.tripKm > 0.5 ? (this.state.tripLitres / this.state.tripKm) * 100 : 7.5;
    return avg > 0 ? (this.state.fuelLitres / avg) * 100 : 0;
  }

  averageConsumption(): number {
    return this.state.tripKm > 0.05 ? (this.state.tripLitres / this.state.tripKm) * 100 : 0;
  }
}
