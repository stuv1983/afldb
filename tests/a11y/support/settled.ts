import type { Locator } from '@playwright/test';

/** One finished reading of how an element is painted. */
export type PaintedOutline = {
  style: string;
  width: string;
  offset: string;
  /** Contrast of the outline colour with what is behind it, the opacity of the ancestors applied. */
  ratio: number;
  /** Animation frames looked at before two in a row agreed with no transition running. */
  frames: number;
};

/**
 * Reads an element's outline once it has FINISHED changing, never on a guessed delay.
 *
 * The site's reduced-motion rule shortens transitions to 0.01 ms; it does not remove them, so the first frame after a
 * state change still paints the old value (cycle 26 Dec 2026: 3px at 1.16:1 on the first frame, 2px at 7.65:1 once
 * settled). Ready means: no animation or transition is unfinished on the element or an ancestor (whose background and
 * opacity count too), and two consecutive frames read exactly the same. If that does not happen within `timeoutMs`
 * this throws with the last reading: something that never settles is a failure, not a reading.
 */
export async function settledOutline(target: Locator, timeoutMs = 3_000): Promise<PaintedOutline> {
  return target.evaluate(async (element, limit) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (colour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return { rgb: [r, g, b], alpha: a / 255 };
    };
    const over = (top: number[], under: number[], alpha: number) => top.map((v, i) => v * alpha + under[i] * (1 - alpha));
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const chain: Element[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) chain.push(node);

    const read = () => {
      let backdrop = [255, 255, 255];
      let opacity = 1;
      for (const node of [...chain].reverse()) {
        const style = getComputedStyle(node);
        const background = rgba(style.backgroundColor);
        backdrop = over(background.rgb, backdrop, background.alpha);
        opacity *= Number(style.opacity);
      }
      const style = getComputedStyle(element);
      const colour = rgba(style.outlineColor);
      const [a, b] = [luminance(over(colour.rgb, backdrop, colour.alpha * opacity)), luminance(backdrop)];
      return {
        style: style.outlineStyle,
        width: style.outlineWidth,
        offset: style.outlineOffset,
        ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100,
      };
    };

    const deadline = performance.now() + limit;
    let previous = '';
    let frames = 0;
    while (performance.now() < deadline) {
      await new Promise((next) => { requestAnimationFrame(next); });
      frames += 1;
      const reading = read(); // resolves style first, so a transition it starts is listed below
      const moving = chain.some((node) => node.getAnimations().some((a) => a.playState !== 'finished' && a.playState !== 'idle'));
      const text = JSON.stringify(reading);
      if (!moving && text === previous) return { ...reading, frames };
      previous = moving ? '' : text;
    }
    throw new Error(`the element did not settle within ${limit} ms (${frames} frames); last reading ${JSON.stringify(read())}`);
  }, timeoutMs);
}
