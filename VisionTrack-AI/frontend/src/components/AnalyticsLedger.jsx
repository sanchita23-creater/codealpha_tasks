import { formatPreciseDuration, getClassColor, titleCase } from '../utils/format.js'

export default function AnalyticsLedger({ result }) {
  const stats = result?.statistics
  const hasStats = Boolean(stats)

  const frames = stats?.processed_frames
  const fps = stats?.video_fps
  const resolution = stats?.resolution
  const trackIds = Array.isArray(stats?.unique_track_ids) ? stats.unique_track_ids : []
  const totalTracks = stats?.total_unique_tracks ?? trackIds.length
  const classes = Array.isArray(stats?.detected_classes) ? stats.detected_classes : []

  const derivedDuration =
    hasStats && Number.isFinite(frames) && Number.isFinite(fps)
      ? formatPreciseDuration(frames, fps)
      : null

  return (
    <section id="analytics" className="section section--analytics">
      <div className="container">
        <header className="section-head">
          <div className="section-head__meta">
            <span className="section-num">03</span>
            <span className="section-kicker">TELEMETRY &amp; CLASSIFICATION LEDGER</span>
          </div>
          <div className="section-head__row">
            <h2 className="section-title">Run statistics</h2>
            <p className="section-note">
              Exact values returned by <code>POST /process/&#123;filename&#125;</code>
            </p>
          </div>
        </header>

        {/* Primary Typographic KPI Band */}
        <div className="metric-strip" aria-label="Primary processing metrics">
          <div className="metric-cell">
            <span className="metric-cell__label">FRAMES PROCESSED</span>
            <span className="metric-cell__value">
              {hasStats ? frames.toLocaleString() : '—'}
            </span>
            <span className="metric-cell__sub">
              {derivedDuration !== null
                ? `≈ ${derivedDuration.toFixed(1)}s sequence duration`
                : 'Sequential OpenCV decode'}
            </span>
          </div>

          <div className="metric-cell">
            <span className="metric-cell__label">VIDEO FRAME RATE</span>
            <span className="metric-cell__value">
              {hasStats ? (
                <>
                  {fps}
                  <span className="metric-cell__unit">fps</span>
                </>
              ) : (
                '—'
              )}
            </span>
            <span className="metric-cell__sub">Preserved source cadence</span>
          </div>

          <div className="metric-cell">
            <span className="metric-cell__label">RESOLUTION</span>
            <span className="metric-cell__value metric-cell__value--mono">
              {hasStats ? resolution : '—'}
            </span>
            <span className="metric-cell__sub">Output frame geometry (px)</span>
          </div>

          <div className="metric-cell metric-cell--accent">
            <span className="metric-cell__label">UNIQUE TRACK IDS</span>
            <span className="metric-cell__value">
              {hasStats ? totalTracks.toLocaleString() : '—'}
            </span>
            <span className="metric-cell__sub">
              {hasStats
                ? `${classes.length} distinct object ${classes.length === 1 ? 'class' : 'classes'}`
                : 'Confirmed SORT identities'}
            </span>
          </div>
        </div>

        {/* Lower Asymmetric Breakdown: Detected Classes + Track ID Registry */}
        <div className="analytics-split">
          <div className="ledger-panel">
            <div className="ledger-panel__head">
              <h3>Detected object classes</h3>
              <span className="mono-label">
                {hasStats ? `${classes.length} CLASSES` : 'PENDING'}
              </span>
            </div>

            {!hasStats ? (
              <p className="ledger-empty">
                No inference run completed yet. Process a video to populate the detected class index.
              </p>
            ) : classes.length === 0 ? (
              <p className="ledger-empty">
                Zero object classes exceeded the backend confidence threshold (0.35) in this sequence.
              </p>
            ) : (
              <>
                <div className="class-ribbon" aria-hidden="true">
                  {classes.map((cls, idx) => (
                    <span
                      key={cls}
                      className="class-ribbon__seg"
                      style={{ backgroundColor: getClassColor(cls, idx) }}
                      title={titleCase(cls)}
                    />
                  ))}
                </div>
                <ul className="class-ledger">
                  {classes.map((cls, idx) => {
                    const color = getClassColor(cls, idx)
                    return (
                      <li key={cls} className="class-ledger__row">
                        <span className="class-ledger__idx">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="class-swatch"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                        <span className="class-ledger__name">{titleCase(cls)}</span>
                        <code className="class-ledger__raw">{cls}</code>
                      </li>
                    )
                  })}
                </ul>
                <p className="ledger-footnote">
                  The backend returns the unique set of detected class names rather than per-class instance counts or confidence aggregates.
                </p>
              </>
            )}
          </div>

          <div className="ledger-panel">
            <div className="ledger-panel__head">
              <h3>Unique track ID registry</h3>
              <span className="mono-label">
                {hasStats ? `${trackIds.length} CONFIRMED` : 'PENDING'}
              </span>
            </div>

            {!hasStats ? (
              <p className="ledger-empty">
                Confirmed SORT track IDs will be indexed here after video processing completes.
              </p>
            ) : trackIds.length === 0 ? (
              <p className="ledger-empty">
                No confirmed tracks were recorded (min_hits = 3 required by SORT).
              </p>
            ) : (
              <>
                <div className="track-grid" role="list" aria-label="Unique tracking IDs">
                  {trackIds.map((id) => (
                    <span key={id} className="track-chip" role="listitem">
                      <span className="track-chip__prefix">ID</span>
                      <span className="track-chip__num">{String(id).padStart(2, '0')}</span>
                    </span>
                  ))}
                </div>
                <p className="ledger-footnote">
                  Non-contiguous IDs occur naturally in SORT when tentative detections expire before reaching the confirmation threshold (<code>min_hits = 3</code>).
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

