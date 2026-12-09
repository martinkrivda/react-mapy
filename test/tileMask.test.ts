import { point } from 'leaflet';
import { describe, expect, it, vi } from 'vitest';

import { applyTileMask } from '../src/leaflet/themeStyles';

const mask = 'linear-gradient(to right, transparent 0, #000 320px)';
const events = 'move zoom viewreset resize';

function setup() {
  const pane = document.createElement('div');
  pane.style.cssText = 'left: 9px; border-left: 1px dotted blue; opacity: 0.6 !important;';
  const previousStyle = pane.style.cssText;
  let size = point(800, 600);
  let origin = point(0, 0);
  let syncViewport: (() => void) | undefined;

  const map = {
    getPane: vi.fn(() => pane),
    getSize: vi.fn(() => size),
    containerPointToLayerPoint: vi.fn(() => origin),
    on: vi.fn((_types: string, listener: () => void) => {
      syncViewport = listener;
    }),
    off: vi.fn((_types: string, listener: () => void) => {
      if (listener === syncViewport) syncViewport = undefined;
    }),
  };
  const cleanup = applyTileMask(map, mask);

  return {
    map,
    style: pane.style,
    previousStyle,
    cleanup,
    panTo: (x: number, y: number) => {
      origin = point(x, y);
      syncViewport?.();
    },
    resize: (w: number, h: number) => {
      size = point(w, h);
      syncViewport?.();
    },
  };
}

describe('applyTileMask', () => {
  it('initially sizes the mask and tile pane to the viewport', () => {
    const { style, map, cleanup } = setup();
    expect(map.getPane).toHaveBeenCalledWith('tilePane');
    expect(map.on).toHaveBeenCalledWith(events, expect.any(Function));
    const expected = document.createElement('div').style;
    expected.maskImage = mask;
    expect(style.maskImage).toBe(expected.maskImage);
    expect(style.maskSize).toBe('800px 600px');
    expect(style.maskPosition).toBe('0px 0px');
    expect(style.maskOrigin).toBe('padding-box');
    expect(style.maskClip).toBe('border-box');
    expect(style.maskRepeat).toBe('no-repeat');
    expect(style.pointerEvents).toBe('none');
    expect(style.boxSizing).toBe('content-box');
    expect(style.width).toBe('800px');
    expect(style.height).toBe('600px');
    expect(style.left).toBe('0px');
    expect(style.top).toBe('0px');
    expect(style.borderWidth).toBe('0px');
    cleanup();
  });

  it('expands toward a positive viewport origin, without moving the pane origin', () => {
    const { style, panTo, cleanup } = setup();
    panTo(200, 120);
    expect(style.width).toBe('1000px');
    expect(style.height).toBe('720px');
    expect(style.left).toBe('0px');
    expect(style.top).toBe('0px');
    expect(style.maskPosition).toBe('200px 120px');
    expect(style.maskSize).toBe('800px 600px');
    cleanup();
  });

  it('adds transparent borders at a negative origin and tracks resizing', () => {
    const { style, panTo, resize, cleanup } = setup();
    panTo(-300, -80);
    expect(style.borderWidth).toBe('80px 0px 0px 300px');
    expect(style.left).toBe('-300px');
    expect(style.top).toBe('-80px');
    expect(style.width).toBe('500px');
    expect(style.height).toBe('520px');
    expect(style.maskPosition).toBe('-300px -80px');

    resize(200, 150);
    expect(style.width).toBe('0px');
    expect(style.height).toBe('70px');
    expect(style.maskSize).toBe('200px 150px');
    cleanup();
  });

  it('unsubscribes the exact listener and restores the complete inline style', () => {
    const { map, style, previousStyle, cleanup, panTo } = setup();
    panTo(-300, -80);
    const listener = map.on.mock.calls[0]?.[1];
    cleanup();
    expect(map.off).toHaveBeenCalledExactlyOnceWith(events, listener);
    expect(style.cssText).toBe(previousStyle);
    panTo(200, 120);
    expect(style.cssText).toBe(previousStyle);
  });
});
