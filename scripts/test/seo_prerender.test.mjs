import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { JSDOM } from 'jsdom';

import { renderContent, renderHead, setRootLang } from '../generate/seo_prerender.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('SEO prerender keeps brand-only boot content and drops EnkeeBot product links', () => {
  for (const lang of ['en', 'zh']) {
    const contentDocument = new JSDOM(renderContent(lang)).window.document;
    const seoContainer = contentDocument.querySelector('.boot-seo');
    const bootLogo = contentDocument.querySelector('.boot-seo .boot-logo');
    const bootTitle = contentDocument.querySelector('.boot-seo .boot-title');

    assert.equal(seoContainer?.getAttribute('aria-hidden'), 'true');
    assert.ok(bootLogo?.getAttribute('src').includes('/logos/diurdfviewer-icon.svg'));
    assert.ok(bootTitle?.textContent.includes('DiUrdfViewer'));
    // Related-product links were removed as part of the rebrand.
    assert.equal(contentDocument.querySelector('.boot-seo nav'), null);

    const headDocument = new JSDOM(`<head>${renderHead(lang)}</head>`).window.document;
    const jsonLd = JSON.parse(
      headDocument.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}',
    );
    assert.equal(jsonLd.name, 'DiUrdfViewer');
    assert.ok(!('mentions' in jsonLd));
  }

  const sourceTemplate = readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  assert.ok(sourceTemplate.includes('DiUrdfViewer'));
  assert.ok(!sourceTemplate.includes('botworld.enkeebot.com'));
  assert.ok(!sourceTemplate.includes('motion.enkeebot.com'));
  assert.ok(!sourceTemplate.includes('botlab.enkeebot.com'));
});

test('root lang normalization gives the en variant lang="en" and the zh variant lang="zh-CN"', () => {
  // Mirrors the main() chain: source ships zh-CN, the en variant is normalized
  // first, then zh is derived from the (now en) page.
  const sourceTemplate = readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  assert.ok(sourceTemplate.includes('<html lang="zh-CN"'));

  const enPage = setRootLang(sourceTemplate, 'en');
  assert.ok(enPage.includes('<html lang="en"'));
  assert.ok(!enPage.includes('<html lang="zh-CN"'));

  const zhPage = setRootLang(enPage, 'zh-CN');
  assert.ok(zhPage.includes('<html lang="zh-CN"'));
  assert.ok(!zhPage.includes('<html lang="en"'));
});
