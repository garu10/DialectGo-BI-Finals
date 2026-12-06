import { BarChart3, ExternalLink, Database } from 'lucide-react';

export default function PowerBIReport() {
  const embedUrl = (import.meta.env.VITE_POWERBI_EMBED_URL || '').trim();

  return (
    <div className="glass-card" style={{ padding: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 18,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="stat-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <BarChart3 size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-primary)' }}>
              DialectGo Business Intelligence (Power BI)
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Powered by local MySQL (<code>dialectgo_bi</code>) &middot; Connected via MySQL ODBC
            </p>
          </div>
        </div>
        {embedUrl && (
          <a
            className="btn btn-secondary btn-sm"
            href={embedUrl}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            Open Fullscreen <ExternalLink size={14} />
          </a>
        )}
      </div>

      {!embedUrl ? (
        <div className="info-box" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <Database size={16} />
            Power BI Embed URL Not Configured Yet
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5 }}>
            Publish your <code>.pbix</code> dashboard from Power BI Desktop to Power BI Service (
            <strong>File &rarr; Embed report &rarr; Website or portal</strong>), then add this line to{' '}
            <code>web/.env</code> and restart Vite:
          </p>
          <pre
            style={{
              margin: 0,
              padding: 12,
              borderRadius: 8,
              background: 'rgba(66, 28, 0, 0.06)',
              fontSize: '0.8rem',
              overflowX: 'auto',
            }}
          >
            VITE_POWERBI_EMBED_URL=https://app.powerbi.com/reportEmbed?reportId=YOUR_REPORT_ID&amp;autoAuth=true&amp;navContentPaneEnabled=false&amp;filterPaneEnabled=false
          </pre>
        </div>
      ) : (
        <iframe
          title="DialectGo Power BI Dashboard"
          src={embedUrl}
          style={{
            width: '100%',
            height: '76vh',
            border: '1px solid var(--border-medium)',
            borderRadius: 12,
            background: '#fff',
          }}
          allowFullScreen
        />
      )}
    </div>
  );
}

