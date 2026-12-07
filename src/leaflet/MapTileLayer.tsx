import { tileLayer, type TileErrorEvent, type TileEvent, type TileLayerOptions } from 'leaflet';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { TileProvider } from '../core/providers';
import { useLeafletMap } from './context';
import { runWhenMapReady } from './lifecycle';
import { retainProviderBranding } from './providerBranding';

/**
 * Props for the renderer-agnostic tile layer wrapper.
 */
export interface MapTileLayerProps {
  layerOptions?: TileLayerOptions;
  provider: TileProvider;
  showProviderBranding?: boolean;
  /** Called for every failed tile, with API key query parameters removed. */
  onTileError?: (event: { url: string; coords: { x: number; y: number; z: number } }) => void;
  /** Non-blocking content shown above the map during a streak of failed tiles. */
  tileErrorFallback?: ReactNode;
  /** Consecutive failures needed to show the fallback (positive integer, default: 4). */
  tileErrorThreshold?: number;
}

const DEFAULT_TILE_ERROR_THRESHOLD = 4;

function getTileSource(tile: HTMLElement): string {
  return tile instanceof HTMLImageElement ? tile.src : '';
}

function sanitizeTileUrl(source: string): string {
  try {
    const url = new URL(source);
    for (const name of [...url.searchParams.keys()]) {
      if (['apikey', 'key'].includes(name.toLowerCase())) url.searchParams.delete(name);
    }
    return url.href;
  } catch {
    // Never pass on an unparsed URL that might contain credentials.
    return '';
  }
}

/**
 * Adds a tile layer to the current map using a provider object.
 */
export function MapTileLayer({
  layerOptions,
  onTileError,
  provider,
  showProviderBranding = true,
  tileErrorFallback,
  tileErrorThreshold = DEFAULT_TILE_ERROR_THRESHOLD,
}: MapTileLayerProps) {
  const map = useLeafletMap();
  const onTileErrorRef = useRef(onTileError);
  const [tileErrorStreak, setTileErrorStreak] = useState(0);
  const observeTiles = onTileError != null || tileErrorFallback != null;
  const threshold =
    Number.isInteger(tileErrorThreshold) && tileErrorThreshold > 0
      ? tileErrorThreshold
      : DEFAULT_TILE_ERROR_THRESHOLD;

  useEffect(() => {
    onTileErrorRef.current = onTileError;
  }, [onTileError]);

  useEffect(() => {
    const providerConfig = provider.getLayerConfig();
    const layer = tileLayer(provider.urlTemplate, {
      ...providerConfig,
      ...layerOptions,
      attribution: layerOptions?.attribution ?? provider.attribution,
    });
    let mounted = false;
    let releaseBranding = () => {};
    // Leaflet may set errorTileUrl on the image before emitting tileerror.
    const sources = new WeakMap<HTMLElement, string>();
    const failedTiles = new WeakSet<HTMLElement>();
    const onStart = ({ tile }: TileEvent) => {
      sources.set(tile, getTileSource(tile));
    };
    const onError = ({ tile, coords }: TileErrorEvent) => {
      failedTiles.add(tile);
      setTileErrorStreak((count) => count + 1);
      const { x, y, z } = coords;
      onTileErrorRef.current?.({
        url: sanitizeTileUrl(sources.get(tile) || getTileSource(tile)),
        coords: { x, y, z },
      });
    };
    const onLoad = ({ tile }: TileEvent) => {
      // A loaded Leaflet error placeholder is not a recovered raster tile.
      if (
        failedTiles.has(tile) &&
        layer.options.errorTileUrl &&
        getTileSource(tile) !== sources.get(tile)
      )
        return;
      setTileErrorStreak(0);
    };

    if (observeTiles) {
      layer.on('tileloadstart', onStart);
      layer.on('tileerror', onError);
      layer.on('tileload', onLoad);
    }
    const cancel = runWhenMapReady(map, () => {
      setTileErrorStreak(0);
      layer.addTo(map);
      mounted = true;

      if (showProviderBranding) {
        releaseBranding = retainProviderBranding(map, provider);
      }
    });

    return () => {
      cancel();
      if (observeTiles) {
        layer.off('tileloadstart', onStart);
        layer.off('tileerror', onError);
        layer.off('tileload', onLoad);
      }
      releaseBranding();

      if (mounted) {
        layer.remove();
      }
    };
  }, [layerOptions, map, observeTiles, provider, showProviderBranding]);

  if (tileErrorStreak < threshold || tileErrorFallback == null || tileErrorFallback === false)
    return null;

  return createPortal(
    <div
      className="react-mapy-tile-error-fallback"
      style={{ position: 'absolute', inset: 0, zIndex: 650, pointerEvents: 'none' }}
    >
      {tileErrorFallback}
    </div>,
    map.getContainer(),
  );
}
