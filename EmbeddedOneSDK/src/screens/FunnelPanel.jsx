const fmt = (ms) => {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

const STATUS_META = {
  not_reached: { dot: '○', cls: 'not-reached', text: 'not reached' },
  entered: { dot: '◉', cls: 'entered', text: 'on screen' },
  completed: { dot: '●', cls: 'completed', text: 'completed' },
  failed: { dot: '✕', cls: 'failed', text: 'failed' },
  abandoned: { dot: '✕', cls: 'abandoned', text: 'DROPPED OFF' },
};

const FunnelPanel = ({ snapshot, analyticsLog }) => {
  const { steps, firstPaintMs, dropOff, running } = snapshot;
  const reached = steps.filter((s) => s.status !== 'not_reached');

  return (
    <>
      <div className="panel-section">
        <h3 className="panel-title">
          Drop-off funnel {running && <span className="live-dot">live</span>}
        </h3>

        {reached.length === 0 && (
          <p className="field-hint">
            Run a journey to populate the funnel. Hit <strong>Abandon</strong> part-way
            through to see a drop-off recorded.
          </p>
        )}

        {reached.length > 0 && (
          <ol className="funnel">
            {steps.map((s) => {
              const meta = STATUS_META[s.status];
              return (
                <li key={s.key} className={`funnel-step ${meta.cls}`}>
                  <span className="funnel-dot">{meta.dot}</span>
                  <span className="funnel-body">
                    <span className="funnel-label">
                      {s.label}
                      {s.optional && s.status === 'not_reached' && (
                        <span className="funnel-off"> · off</span>
                      )}
                    </span>
                    <span className="funnel-meta">
                      {meta.text}
                      {s.dwellMs !== null && ` · ${fmt(s.dwellMs)}`}
                      {s.friction.length > 0 && (
                        <span className="funnel-friction">
                          {' '}
                          · {s.friction.length} stumble
                          {s.friction.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {dropOff && (
          <div className="dropoff-callout">
            <strong>Lost at: {dropOff.label}</strong>
            <span>
              Applicant spent {fmt(dropOff.dwellMs)} on this screen and never completed it.
            </span>
          </div>
        )}

        {firstPaintMs !== null && (
          <p className="field-hint">
            First paint <strong>{fmt(firstPaintMs)}</strong> after the{' '}
            <code>journey()</code> call.
          </p>
        )}
      </div>

      {analyticsLog.length > 0 && (
        <div className="panel-section">
          <h3 className="panel-title">Analytics events ({analyticsLog.length})</h3>
          <div className="event-log">
            {[...analyticsLog].reverse().map((e, i) => (
              <div key={`${e.at}-${i}`} className="analytics-row">
                <span className={`analytics-name ${e.name.replace(/_/g, '-')}`}>
                  {e.name}
                </span>
                <span className="analytics-props">
                  {Object.entries(e.props)
                    .filter(([, v]) => v !== null && v !== undefined)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(' ')}
                </span>
              </div>
            ))}
          </div>
          <p className="field-hint">
            Vendor-neutral payloads — point the tracker&apos;s <code>sink</code> at GA4,
            Segment or your own collector.
          </p>
        </div>
      )}
    </>
  );
};

export default FunnelPanel;
