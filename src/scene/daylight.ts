import { Color } from 'three';
import { DEFAULT_SITE, sunAt } from '../model/sun';
import type { Site } from '../model/types';

export interface Daylight {
  /** Towards the sun, or the moon at night. */
  direction: [number, number, number];
  /** From 0 at night to 1 in full daylight. */
  day: number;
  sun: string;
  sunIntensity: number;
  sky: string;
}

const smooth = (v: number, from: number, to: number) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (from: string, to: string, t: number) =>
  `#${new Color(from).lerp(new Color(to), t).getHexString()}`;

/** The light at a time of day, in hours, in a month from 0 to 11. */
export function daylight(hour: number, month = 3, site: Site = DEFAULT_SITE): Daylight {
  const { x, y, height } = sunAt(site, month, hour);
  const day = smooth(height, -0.12, 0.2);
  // How much of the light's path is through the haze near the horizon.
  const low = 1 - smooth(height, 0.05, 0.6);

  // At night the moon takes over, high enough to show the shape of the home.
  const night = height < 0;
  const direction: Daylight['direction'] = night
    ? [-0.5, 1.2, 0.5]
    : [x, Math.max(0.06, Math.sin(height)), y];
  const dusk = low * smooth(height, -0.25, 0.02);
  return {
    direction,
    day,
    sun: night ? '#9db4dd' : mix('#fff3e0', '#ff9b52', low * low),
    sunIntensity: night ? 0.25 * smooth(-height, 0, 0.15) : 2.2 * smooth(height, 0, 0.35),
    sky: mix(mix('#1a2433', '#e6ecee', day), '#f0b78c', dusk * 0.75),
  };
}
