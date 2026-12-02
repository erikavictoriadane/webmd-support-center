import type { SupportCenterRuntimeConfig } from './vite-env';

interface AppProps {
  config?: SupportCenterRuntimeConfig;
}

export function App({ config }: AppProps) {
  return (
    <section className="sc-card" aria-label="Support Center Environment Status">
      <h2 className="sc-heading">Support Center</h2>
      <p className="sc-subtitle">
        Local plugin scaffold mounted successfully. Article gallery and Markdown reader will be implemented in the next phase.
      </p>
      <dl className="sc-meta-grid">
        <div className="sc-meta-item">
          <dt className="sc-meta-label">Plugin Version</dt>
          <dd className="sc-meta-value">{config?.version ?? 'unknown'}</dd>
        </div>
        <div className="sc-meta-item">
          <dt className="sc-meta-label">Multisite Mode</dt>
          <dd className="sc-meta-value">
            {config ? (config.isMultisite ? `Enabled (Blog ID ${config.blogId})` : 'Single Site') : 'unknown'}
          </dd>
        </div>
        <div className="sc-meta-item">
          <dt className="sc-meta-label">Site URL</dt>
          <dd className="sc-meta-value">{config?.siteUrl ?? 'unknown'}</dd>
        </div>
        <div className="sc-meta-item">
          <dt className="sc-meta-label">REST API Base</dt>
          <dd className="sc-meta-value">{config?.restUrl ?? 'unknown'}</dd>
        </div>
      </dl>
    </section>
  );
}
