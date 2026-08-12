import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { translations } from '@/shared/i18n';
import { SettingsAboutPane } from './SettingsAboutPane.tsx';

test('SettingsAboutPane shows the DiUrdfViewer brand and drops partner credits', () => {
  const markup = renderToStaticMarkup(
    React.createElement(SettingsAboutPane, { t: translations.zh }),
  );

  assert.match(markup, />DiUrdfViewer</, 'brand name should be rendered');
  assert.doesNotMatch(markup, /URDF Studio/);
  assert.doesNotMatch(markup, /BotWorld/);
  assert.doesNotMatch(markup, /Motion Studio/);
  assert.doesNotMatch(markup, /Motphys/);
  assert.doesNotMatch(markup, /D-Robotics/);
  assert.doesNotMatch(markup, /logos\/botworld-logo\.png/);
});
