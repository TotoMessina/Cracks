import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getPwaState, readLaunchAction } from '../../utils/pwa';

const ROOT = path.resolve(import.meta.dirname, '../../..');

describe('PWA readiness', () => {
  it('provides a complete web app manifest with icons and shortcuts', () => {
    const manifestPath = path.join(ROOT, 'public', 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    expect(manifest.id).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.icons.some(i => i.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(manifest.icons.some(i => i.purpose === 'maskable')).toBe(true);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(3);

    manifest.icons.forEach(icon => {
      const assetPath = path.join(ROOT, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(assetPath)).toBe(true);
    });
  });

  it('includes a service worker with offline cache handlers and safe default state', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
    expect(sw).toContain('precache-manifest.json');
    expect(sw).toContain('SKIP_WAITING');
    expect(sw).toContain('ignoreSearch: true');

    const state = getPwaState();
    expect(state).toMatchObject({
      canInstall: false,
      isInstalled: false,
      updateReady: false,
    });
    expect(readLaunchAction()).toBeNull();
  });
});
