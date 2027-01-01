import { Color } from 'three';

export interface Daylight {
  /** Towards the sun, or the moon at night. North is up on the plan. */
  direction: [number, number, number];
  /** From 0 at night to 1 in full daylight. */
  day: number;
  sun: string;
  sunIntensity: number;
  sky: string;
}

const NOON_HEIGHT = (58 * Math.PI) / 180;
const SUNRISE = 6;

const smooth = (v: number, from: number, to: number) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (from: string, to: string, t: number) =>
  `#${new Color(from).lerp(new Color(to), t).getHexString()}`;

/** The light at a time of day, in hours, somewhere around the equinox. */
export function daylight(hour: number): Daylight {
  const turn = ((hour - SUNRISE) / 12) * Math.PI;
  const height = Math.asin(Math.sin(turn) * Math.sin(NOON_HEIGHT));
  const day = smooth(height, -0.12, 0.2);
  // How much of the light's path is through the haze near the horizon.
  const low = 1 - smooth(height, 0.05, 0.6);

  // At night the moon takes over, high enough to show the shape of the home.
  const night = height < 0;
  const direction: Daylight['direction'] = night
    ? [-0.5, 1.2, 0.5]
    : [
        Math.cos(turn),
        Math.max(0.06, Math.sin(turn) * Math.sin(NOON_HEIGHT)),
        Math.sin(turn) * Math.cos(NOON_HEIGHT),
      ];
  const dusk = low * smooth(height, -0.25, 0.02);
  return {
    direction,
    day,
    sun: night ? '#9db4dd' : mix('#fff3e0', '#ff9b52', low * low),
    sunIntensity: night ? 0.25 * smooth(-height, 0, 0.15) : 2.2 * smooth(height, 0, 0.35),
    sky: mix(mix('#1a2433', '#e6ecee', day), '#f0b78c', dusk * 0.75),
  };
}

export function formatHour(hour: number) {
  const minutes = Math.round(hour * 60);
  return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
