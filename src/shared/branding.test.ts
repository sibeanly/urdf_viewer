import assert from 'node:assert/strict';
import test from 'node:test';

import { BRAND } from './branding.ts';

test('BRAND carries the DiUrdfViewer product identity', () => {
  assert.equal(BRAND.name, 'DiUrdfViewer');
  assert.ok(BRAND.tagline.zh.length > 0, 'zh tagline should be present');
  assert.ok(BRAND.tagline.en.length > 0, 'en tagline should be present');
  assert.match(
    BRAND.logo.icon,
    /^\/logos\/.+\.svg$/,
    'icon should point at an svg asset under public/logos',
  );
  assert.equal(BRAND.themeColor, '#2563eb');
});
