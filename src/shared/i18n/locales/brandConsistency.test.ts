import assert from 'node:assert/strict';
import test from 'node:test';

import { translations } from '@/shared/i18n';

const BRAND_SENSITIVE_KEYS = [
  'appName',
  'documentTitle',
  'aboutCopyright',
  'sourceCodeLoadErrorLogPrefix',
  'appErrorBoundaryLogPrefix',
  'botWorldImportTitleBlink',
  'pluginLaunchedTitleBlink',
  'importPrimitiveGeometryHint',
] as const;

for (const lang of ['en', 'zh'] as const) {
  test(`${lang} locale carries the DiUrdfViewer brand`, () => {
    for (const key of BRAND_SENSITIVE_KEYS) {
      assert.match(translations[lang][key], /DiUrdfViewer/, `${key} should include the product name`);
    }
  });
}

test('report footer carries the DiUrdfViewer brand in both languages', () => {
  assert.match(translations.en.reportGeneratedByUrdfStudio, /DiUrdfViewer/);
  assert.match(translations.zh.reportGeneratedByUrdfStudio, /DiUrdfViewer/);
});
