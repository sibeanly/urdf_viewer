/**
 * Single source of truth for the DiUrdfViewer product identity.
 * Every UI/hidden brand touchpoint reads from here so a rename is a one-line change.
 */
export const BRAND = {
  /** Product display name shown in header, About, document title, PWA and SEO metadata. */
  name: 'DiUrdfViewer',
  /** Per-language taglines (used in document title and boot splash). */
  tagline: {
    en: 'Robot Design & Visualization Workbench',
    zh: '机器人设计与可视化工作台',
  },
  /** Logo asset paths (public/logos). */
  logo: {
    icon: '/logos/diurdfviewer-icon.svg',
  },
  /** Primary accent color, kept identical to the pre-rebrand theme. */
  themeColor: '#2563eb',
} as const;
