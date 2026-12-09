import { describe, expect, it } from 'vitest';
import { Simulator } from './simulator.js';
import { PARAMS_330E, VehicleModel } from './vehicle-model.js';
import { getScenario } from './scenarios.js';

const wall = () => new Date(2026, 11, 9, 14, 0, 0);

/** Step a bare model for `seconds`. */
function drive(m: VehicleModel, seconds: number, step = 1 / 60): void {
  for (let t = 0; t < seconds; t += step) m.step(step);
}

/** Run a simulator for `seconds` of 60 Hz ticks. */
function run(sim: Simulator, seconds: number, start = 0): number {
  let now = start;
  for (let i = 0; i < seconds * 60; i++) {
    now += 1000 / 60;
    sim.tick(now);
  }
  return now;
}

describe('plug-in hybrid model (330e preview values)', () => {
  it('drives electrically with the engine off and the battery draining', () => {
    const m = new VehicleModel(PARAMS_330E, false);
    Object.assign(m.inputs, { hybridMode: 'ELECTRIC', gearPosition: 'D', throttle: 0.4 });
    const soc0 = m.state.hybridSoc;
    drive(m, 15);
    expect(m.state.engineOn).toBe(false);
    expect(m.state.rpm).toBe(0);
    expect(m.state.speed).toBeGreaterThan(20);
    expect(m.state.hybridPower).toBeGreaterThan(0);
    expect(m.state.hybridSoc).toBeLessThan(soc0);
    expect(m.state.tripLitres).toBe(0);
  });

  it('recuperates when braking: negative power, the charge goes up', () => {
    const m = new VehicleModel(PARAMS_330E, false);
    Object.assign(m.inputs, { hybridMode: 'ELECTRIC', gearPosition: 'D', throttle: 0.5 });
    drive(m, 12);
    Object.assign(m.inputs, { throttle: 0, brake: 0.6 });
    drive(m, 0.3);
    const soc = m.state.hybridSoc;
    drive(m, 2);
    expect(m.state.hybridPower).toBeLessThan(0);
    expect(m.state.hybridSoc).toBeGreaterThan(soc);
  });

  it('starts the engine on a kickdown in Hybrid, and runs it all the time in Sport', () => {
    const m = new VehicleModel(PARAMS_330E, false);
    Object.assign(m.inputs, { hybridMode: 'HYBRID', gearPosition: 'D', throttle: 0.3 });
    drive(m, 5);
    expect(m.state.engineOn).toBe(false);
    m.inputs.throttle = 0.9;
    drive(m, 2);
    expect(m.state.engineOn).toBe(true);
    expect(m.state.rpm).toBeGreaterThan(1000);

    const s = new VehicleModel(PARAMS_330E, false);
    Object.assign(s.inputs, { hybridMode: 'SPORT', gearPosition: 'P', throttle: 0 });
    drive(s, 4);
    expect(s.state.engineOn).toBe(true);
  });

  it('runs the engine below the lowest charge in every mode', () => {
    const m = new VehicleModel(PARAMS_330E, false);
    m.state.hybridSoc = 3;
    Object.assign(m.inputs, { hybridMode: 'ELECTRIC', gearPosition: 'D', throttle: 0.2 });
    drive(m, 4);
    expect(m.state.engineOn).toBe(true);
  });

  it('charges in P with the cable in, even switched off', () => {
    const m = new VehicleModel(PARAMS_330E, false);
    Object.assign(m.inputs, { ignition: false, gearPosition: 'P', charging: true });
    const soc0 = m.state.hybridSoc;
    drive(m, 60);
    expect(m.state.hybridPower).toBeLessThan(-3);
    expect(m.state.hybridSoc).toBeGreaterThan(soc0);
    expect(m.state.engineOn).toBe(false);
  });

  it('leaves a combustion car as it was', () => {
    const m = new VehicleModel({}, false);
    Object.assign(m.inputs, { hybridMode: 'ELECTRIC', gearPosition: 'D', throttle: 0.4 });
    drive(m, 5);
    expect(m.state.engineOn).toBe(true);
    expect(m.state.rpm).toBeGreaterThan(700);
  });
});

describe('simulator with the phev profile', () => {
  it('publishes engine off, the eDrive mode and the battery while driving electrically', () => {
    const sim = new Simulator({ profileId: 'phev', wallClock: wall });
    sim.setInputs({ hybridMode: 'ELECTRIC', gearPosition: 'D', throttle: 0.4 });
    run(sim, 8);
    expect(sim.bus.get('engine.running')?.value).toBe(false);
    expect(sim.bus.get('engine.rpm')?.value).toBe(0);
    expect(sim.bus.get('hybrid.mode')?.value).toBe('ELECTRIC');
    expect(sim.bus.get('hybrid.battery.power')?.value as number).toBeGreaterThan(0);
    expect(sim.bus.get('hybrid.electric.range')?.value as number).toBeGreaterThan(0);
  });

  it('switches the drivetrain with the profile and restores the combustion car', () => {
    const sim = new Simulator({ profileId: 'turbo-ice', wallClock: wall });
    expect(sim.model.params.phev).toBeNull();
    sim.setProfile('phev');
    expect(sim.model.params.phev).not.toBeNull();
    expect(sim.model.params.tankLitres).toBe(40);
    sim.setProfile('turbo-ice');
    expect(sim.model.params.phev).toBeNull();
    expect(sim.model.params.tankLitres).toBe(59);
  });

  it('a PHEV scenario switches to the phev profile and starts the engine on the kickdown', () => {
    const sim = new Simulator({ profileId: 'turbo-ice', wallClock: wall });
    expect(sim.loadScenario('phev-hybrid-transition')).toBe(true);
    expect(sim.publisher.profile.id).toBe('phev');
    const now = run(sim, 8);
    expect(sim.bus.get('engine.running')?.value).toBe(false);
    run(sim, 6, now);
    expect(sim.bus.get('engine.running')?.value).toBe(true);
  });

  it('the data-loss scenario marks the charge invalid instead of keeping it', () => {
    const sim = new Simulator({ wallClock: wall });
    sim.loadScenario('phev-data-loss');
    const now = run(sim, 5);
    expect(sim.bus.get('hybrid.battery.soc')?.valid).toBe(true);
    run(sim, 5, now);
    expect(sim.bus.get('hybrid.battery.soc')?.valid).toBe(false);
  });

  it('every PHEV scenario exists and needs the phev profile', () => {
    for (const id of [
      'phev-electric',
      'phev-hybrid-transition',
      'phev-standstill-charging',
      'phev-data-loss',
    ])
      expect(getScenario(id)?.profileId).toBe('phev');
  });
});
