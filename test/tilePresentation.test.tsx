import { act, render, screen } from '@testing-library/react';
import { type Map as LeafletMapInstance, TileLayer } from 'leaflet';
import { describe, expect, it, vi } from 'vitest';

import { LeafletMap } from '../src/leaflet/LeafletMap';
import { MapTileLayer } from '../src/leaflet/MapTileLayer';
import { createMapyProvider } from '../src/providers/mapy/provider';

const center = { lat: 50, lng: 14 };
const masking = 'linear-gradient(to right, transparent 0, #000 320px)';
const provider = {
  ...createMapyProvider({ apiKey: 'fixture-not-a-secret' }),
  urlTemplate: '/tiles/{z}/{x}/{y}.png?apikey=fixture-not-a-secret',
};
const coords = { x: 1, y: 2, z: 3 };

function captureReadyMap() {
  let instance: LeafletMapInstance | undefined;
  return {
    whenReady: (map: LeafletMapInstance) => {
      instance = map;
    },
    get: () => {
      if (!instance) throw new Error('Leaflet map was not initialized');
      return instance;
    },
  };
}

function getLayer(map: LeafletMapInstance) {
  const tiles: TileLayer[] = [];
  map.eachLayer((layer) => {
    if (layer instanceof TileLayer) tiles.push(layer);
  });
  const layer = tiles[0];
  if (!layer) throw new Error('TileLayer not found');
  return layer;
}

function image(source = '/tiles/3/1/2.png?apikey=first&key=second&apiKey=third&lang=cs') {
  const tile = document.createElement('img');
  tile.src = source;
  return tile;
}

describe('tile presentation', () => {
  it('updates and removes the mask only on the real Leaflet tile pane', () => {
    const map = captureReadyMap();
    const view = render(<LeafletMap center={center} zoom={13} whenReady={map.whenReady} />);
    const instance = map.get();
    const pane = instance.getPane('tilePane');
    expect(pane?.style.maskImage).toBe('');
    view.rerender(
      <LeafletMap center={center} theme={{ extends: 'dark', tileMask: masking }} zoom={13} />,
    );
    expect(pane?.style.maskImage).toContain('linear-gradient(to right, transparent 0');
    expect(instance.getContainer().style.maskImage).toBe('');
    expect(instance.getPane('markerPane')?.style.maskImage).toBe('');
    expect(instance.getPane('popupPane')?.style.maskImage).toBe('');

    view.rerender(<LeafletMap center={center} theme="dark" zoom={13} />);
    expect(pane?.style.maskImage).toBe('');
    expect(pane?.style.getPropertyValue('-webkit-mask-image')).toBe('');
  });

  it('sanitizes each error, shows fallback after four errors, and resets on success', () => {
    const map = captureReadyMap();
    const onTileError = vi.fn();
    const view = render(
      <LeafletMap center={center} zoom={13} whenReady={map.whenReady}>
        <MapTileLayer
          provider={provider}
          onTileError={onTileError}
          tileErrorFallback={<p role="status">Tiles unavailable</p>}
          showProviderBranding={false}
        />
      </LeafletMap>,
    );
    const layer = getLayer(map.get());
    const fail = () => layer.fire('tileerror', { coords, tile: image() });

    act(() => {
      for (let i = 0; i < 3; i++) fail();
    });
    expect(screen.queryByRole('status')).toBeNull();
    act(() => {
      fail();
    });
    expect(screen.getByRole('status')).toHaveTextContent('Tiles unavailable');
    expect(onTileError).toHaveBeenCalledTimes(4);
    expect(onTileError).toHaveBeenCalledWith({
      coords,
      url: new URL('/tiles/3/1/2.png?lang=cs', document.baseURI).href,
    });

    act(() => {
      layer.fire('tileload', { coords, tile: image() });
      fail();
    });
    expect(screen.queryByRole('status')).toBeNull();

    view.unmount();
    fail();
    expect(onTileError).toHaveBeenCalledTimes(5);
  });

  it('reports the original source and does not count an error placeholder as recovery', () => {
    const map = captureReadyMap();
    const onTileError = vi.fn();
    render(
      <LeafletMap center={center} zoom={13} whenReady={map.whenReady}>
        <MapTileLayer
          provider={provider}
          onTileError={onTileError}
          tileErrorThreshold={1}
          tileErrorFallback={<p role="status">Tiles unavailable</p>}
          layerOptions={{ errorTileUrl: '/placeholder.png' }}
          showProviderBranding={false}
        />
      </LeafletMap>,
    );
    const layer = getLayer(map.get());
    const tile = image();
    act(() => {
      layer.fire('tileloadstart', { coords, tile });
      tile.src = '/placeholder.png';
      layer.fire('tileerror', { coords, tile });
      layer.fire('tileload', { coords, tile });
    });
    expect(onTileError).toHaveBeenCalledWith({
      coords,
      url: new URL('/tiles/3/1/2.png?lang=cs', document.baseURI).href,
    });
    expect(screen.getByRole('status')).toHaveTextContent('Tiles unavailable');
  });
});
