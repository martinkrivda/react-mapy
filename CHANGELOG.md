# Changelog

## 0.3.1

### Patch Changes

### patch

- Keep the tile-only CSS mask aligned with the viewport when panning, zooming, or resizing a Leaflet map.

## 0.3.0

### Minor Changes

### minor

- Add an optional tile-only CSS mask to Leaflet themes, without changing markers, popups, controls, or pointer interactions.
- Add opt-in tile load diagnostics with API key query parameters removed and a configurable fallback that clears on tile recovery.
- Use Node.js 26 LTS for development and releases, while retaining support for existing compatible Node.js runtimes.

### Patch Changes

### patch

- Require fast-xml-parser 5.12.1 or later to include the upstream XML validation security fixes.

## 0.2.1

### Patch Changes

### patch

- stabilize markercluster runtime loading in ESM

## 0.2.0

### Minor Changes

### minor

- marker clustering

## 0.1.5

### Patch Changes

### patch

- Fix built-in `ofeed` marker preset asset loading in consumer applications by bundling
- preset SVGs into the published library output instead of relying on host-app root asset
- paths.
- Add light and dark color scheme support for the built-in `ofeed` marker preset so host
- applications can select the appropriate variant for different map themes.

## 0.1.4

### Patch Changes

### patch

- Fix npm publishing so release builds always generate and include the `dist`
- files exported by the package. This prevents installed consumer applications
- from failing on missing runtime and type entrypoints after installing the
- published library.

## 0.1.3

### Patch Changes

### patch

- add contributing documentation

## 0.1.2

### Patch Changes

### patch

- add contributing documentation

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the versioning policy follows [Semantic Versioning](https://semver.org/).

## 0.1.1

### patch

- Bootstrap the published `react-mapy` package structure and repository
  policies.
