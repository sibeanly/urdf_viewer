import { BRAND } from '@/shared/branding';
import type { TranslationKeys } from '@/shared/i18n';

interface SettingsAboutPaneProps {
  t: TranslationKeys;
}

export function SettingsAboutPane({ t }: SettingsAboutPaneProps) {
  const appVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : null;

  return (
    <div className="overflow-hidden rounded-[12px] border border-border-black bg-panel-bg">
      <section className="px-4 py-3.5">
        <div className="flex items-start gap-3">
          <img
            src={BRAND.logo.icon}
            alt={BRAND.name}
            width={40}
            height={40}
            loading="eager"
            decoding="async"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-text-primary">
              {BRAND.name}
            </h3>
            {appVersion ? (
              <p className="mt-0.5 text-[10px] text-text-tertiary">
                {t.version} {appVersion}
              </p>
            ) : null}
            <p className="mt-1 max-w-[30rem] line-clamp-2 text-[11.5px] leading-5 text-text-secondary">
              {t.aboutDescription}
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-border-black/70 px-4 py-2.5 text-[10px] leading-4.5 text-text-tertiary">
        <div className="space-y-0.5">
          <p>{t.aboutCopyright}</p>
          <p>{t.aboutOpenSource}</p>
        </div>
      </section>
    </div>
  );
}

export default SettingsAboutPane;
