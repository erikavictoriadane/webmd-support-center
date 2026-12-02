import type { SupportCenterCtaConfig } from '../vite-env';

interface SupportCtaProps {
  cta?: SupportCenterCtaConfig;
}

function isSafeCtaUrl(url: string): boolean {
  return /^(https?:\/\/|tel:|mailto:|\/)/i.test(url.trim());
}

export function SupportCta({ cta }: SupportCtaProps) {
  if (!cta?.enabled) {
    return null;
  }

  if (!cta.heading && !cta.body && !cta.buttonLabel) {
    return null;
  }

  const hasValidButton = Boolean(cta.buttonLabel && cta.buttonUrl && isSafeCtaUrl(cta.buttonUrl));

  return (
    <aside className="sc-cta-banner" aria-label={cta.heading || 'Additional Support'}>
      <div className="sc-cta-copy">
        {cta.heading && <h2 className="sc-cta-heading">{cta.heading}</h2>}
        {cta.body && <p className="sc-cta-body">{cta.body}</p>}
      </div>
      {hasValidButton && (
        <a href={cta.buttonUrl} className="sc-cta-action">
          {cta.buttonLabel}
        </a>
      )}
    </aside>
  );
}
