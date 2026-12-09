import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

interface Sample {
  value: unknown;
  at: number;
  valid: boolean;
}
interface Store {
  set(id: string, v: unknown, at?: number): void;
  invalidate(id: string): void;
  get(id: string): Sample | undefined;
}
type FakeFs = {
  files: Record<string, string>;
  writeFileSync(p: string, d: string): void;
  renameSync(a: string, b: string): void;
  readFileSync(p: string): string;
};

const P = require('./phev.js') as {
  SHARED: string;
  WANTED: string;
  SOC_MAX_AGE_MS: number;
  POWER_MAX_AGE_MS: number;
  hybridModeOf(raw: unknown): string | null;
  hvBatteryTempOf(raw: unknown): number | null;
  hvVoltageOf(raw: unknown): number | null;
  electricRangeOf(raw: unknown, miles: boolean): number | null;
  parseShared(text: string, now: number): { soc: number | null; kw: number | null };
  EDriveLink: new (
    store: Store,
    log: { info(s: string): void } | null,
    deps: { fs: FakeFs; wants?: () => { soc: boolean; power: boolean } },
  ) => { tick(now: number, on: boolean): void };
};
const { SignalStore } = require('./signals.js') as { SignalStore: new () => Store };

function fakeFs(): FakeFs {
  const files: Record<string, string> = {};
  return {
    files,
    writeFileSync: (p, d) => {
      files[p] = d;
    },
    renameSync: (a, b) => {
      const v = files[a];
      if (v !== undefined) files[b] = v;
      delete files[a];
    },
    readFileSync: (p) => {
      const v = files[p];
      if (v === undefined) throw new Error('ENOENT');
      return v;
    },
  };
}

describe('hybrid mode (FES.statusFESVehicleDynamicSwitchHMI)', () => {
  it('reads the eDrive modes by name or number', () => {
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 'PHEV_HYBRID_STANDARD' })).toBe(
      'HYBRID',
    );
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 17 })).toBe('HYBRID');
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 'PHEV_ELECTRIC_STANDARD' })).toBe(
      'ELECTRIC',
    );
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 20 })).toBe('ELECTRIC');
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 'PHEV_SPORT_STANDARD' })).toBe(
      'SPORT',
    );
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 22 })).toBe('BATTERY_CONTROL');
  });
  it('gives no hybrid mode for a combustion car mode or no value', () => {
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 'COMFORT' })).toBeNull();
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 4 })).toBeNull();
    expect(P.hybridModeOf({ actualValueModeDrivingExperience: 0 })).toBeNull();
    expect(P.hybridModeOf(undefined)).toBeNull();
  });
});

describe('HV battery fields', () => {
  it('temperature: raw - 50, 255 and implausible values are no value', () => {
    expect(P.hvBatteryTempOf([{ actualValueTemperatureHighVoltageStorage: 75 }])).toBe(25);
    expect(P.hvBatteryTempOf({ actualValueTemperatureHighVoltageStorage: 255 })).toBeNull();
    expect(P.hvBatteryTempOf({ actualValueTemperatureHighVoltageStorage: 0 })).toBeNull();
    expect(P.hvBatteryTempOf({})).toBeNull();
  });
  it('voltage: volts or tenths of a volt, outside 150-500 V no value', () => {
    expect(P.hvVoltageOf({ actualValueVoltageHighVoltageStorage: 352 })).toBe(352);
    expect(P.hvVoltageOf({ actualValueVoltageHighVoltageStorage: 3521 })).toBeCloseTo(352.1);
    expect(P.hvVoltageOf({ actualValueVoltageHighVoltageStorage: 12 })).toBeNull();
    expect(P.hvVoltageOf({ actualValueVoltageHighVoltageStorage: 65535 })).toBeNull();
  });
  it('electric range: km, miles converted, 0xFFFE and above no value', () => {
    expect(P.electricRangeOf({ displayRangeElectricVehicle: 42 }, false)).toBe(42);
    expect(P.electricRangeOf({ displayRangeElectricVehicle: 10 }, true)).toBeCloseTo(16.09, 2);
    expect(P.electricRangeOf({ displayRangeElectricVehicle: 0 }, false)).toBe(0);
    expect(P.electricRangeOf({ displayRangeElectricVehicle: 0xfffe }, false)).toBeNull();
    expect(P.electricRangeOf(null, false)).toBeNull();
  });
});

describe("eDrive's shared file", () => {
  const now = 1_000_000;
  it('takes a fresh charge and power', () => {
    expect(
      P.parseShared(JSON.stringify({ t: now - 500, soc: 64.5, kw: -12.3 }), now),
    ).toMatchObject({
      soc: 64.5,
      kw: -12.3,
    });
  });
  it('drops a power older than its limit but keeps the slower charge', () => {
    const s = P.parseShared(
      JSON.stringify({ t: now - P.POWER_MAX_AGE_MS - 1, soc: 50, kw: 5 }),
      now,
    );
    expect(s.kw).toBeNull();
    expect(s.soc).toBe(50);
  });
  it('drops everything from an old file, a future file, or a broken one', () => {
    expect(
      P.parseShared(JSON.stringify({ t: now - P.SOC_MAX_AGE_MS - 1, soc: 50, kw: 5 }), now),
    ).toMatchObject({ soc: null, kw: null });
    expect(P.parseShared(JSON.stringify({ t: now + 60000, soc: 50, kw: 5 }), now)).toMatchObject({
      soc: null,
      kw: null,
    });
    expect(P.parseShared('{"t":', now)).toMatchObject({ soc: null, kw: null });
    expect(P.parseShared(JSON.stringify({ t: now, soc: 140 }), now).soc).toBeNull();
  });
});

describe('EDriveLink', () => {
  it('asks eDrive and publishes its values only while the car is on', () => {
    const fs = fakeFs();
    const store = new SignalStore();
    const link = new P.EDriveLink(store, null, { fs });
    const t = 5_000_000;
    fs.files[P.SHARED] = JSON.stringify({ t: t - 100, soc: 71, kw: 8.4 });

    link.tick(t, false);
    expect(fs.files[P.WANTED]).toBeUndefined();
    expect(store.get('hybrid.battery.soc')).toBeUndefined();

    link.tick(t, true);
    expect(JSON.parse(fs.files[P.WANTED] ?? 'null')).toMatchObject({ t, soc: true, power: true });
    expect(store.get('hybrid.battery.soc')).toMatchObject({ value: 71, valid: true, at: t });
    expect(store.get('hybrid.battery.power')).toMatchObject({ value: 8.4, valid: true });
  });
  it('marks the values invalid when eDrive stops writing, instead of keeping them as live', () => {
    const fs = fakeFs();
    const store = new SignalStore();
    const link = new P.EDriveLink(store, null, { fs });
    const t = 5_000_000;
    fs.files[P.SHARED] = JSON.stringify({ t, soc: 71, kw: 8.4 });
    link.tick(t, true);
    link.tick(t + P.SOC_MAX_AGE_MS + 1000, true);
    expect(store.get('hybrid.battery.soc')?.valid).toBe(false);
    expect(store.get('hybrid.battery.power')?.valid).toBe(false);
  });
  it('shows nothing without eDrive installed', () => {
    const fs = fakeFs();
    const store = new SignalStore();
    new P.EDriveLink(store, null, { fs }).tick(1000, true);
    expect(store.get('hybrid.battery.soc')).toBeUndefined();
  });
});
