import { useState } from 'react'
import { Download, Check, Copy, ArrowUp, CheckCircle2 } from 'lucide-react'
import { titleCase } from '../utils/format.js'

export default function ResultsSummary({ result, onDownload, onStartNew }) {
  const [copied, setCopied] = useState(false)

  const stats = result?.statistics
  const classes = Array.isArray(stats?.detected_classes) ? stats.detected_classes : []

  const handleCopy = async () => {
    if (!result?.output_filename) return
    try {
      await navigator.clipboard.writeText(result.output_filename)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <section id="export" className="section section--export">
      <div className="container">
        <header className="section-head">
          <div className="section-head__meta">
            <span className="section-num">04</span>
            <span className="section-kicker">RESULTS &amp; ARCHIVE</span>
          </div>
          <h2 className="section-title">Processed output</h2>
        </header>

        {!result ? (
          <div className="export-empty">
            <p>
              Once a video finishes processing, its output filename, tracking summary, and
              direct download action will appear here.
            </p>
            <a href="#workspace" className="btn btn--outline">
              <ArrowUp size={15} aria-hidden="true" />
              <span>Go to upload workspace</span>
            </a>
          </div>
        ) : (
          <div className="export-sheet">
            <div className="export-sheet__main">
              <div className="export-status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>Processing completed</span>
              </div>

              <div className="export-filename-row">
                <code className="export-filename">{result.output_filename}</code>
                <button
                  type="button"
                  className="btn-copy"
                  onClick={handleCopy}
                  aria-label="Copy output filename"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <p className="export-summary">
                Processed <strong>{stats?.processed_frames?.toLocaleString() ?? '—'} frames</strong> at{' '}
                <strong>{stats?.video_fps ?? '—'} FPS</strong> ({stats?.resolution ?? '—'}), tracking{' '}
                <strong>{stats?.total_unique_tracks ?? 0}</strong> unique object{' '}
                {(stats?.total_unique_tracks ?? 0) === 1 ? 'identity' : 'identities'}
                {classes.length > 0
                  ? ` across ${classes.map((c) => titleCase(c)).join(', ')}.`
                  : ' with no confirmed class labels.'}
              </p>

              <div className="export-meta">
                <span>
                  <span className="mono-label">ENDPOINT</span>
                  <code>GET /results/{result.output_filename}</code>
                </span>
                {stats?.output_path && (
                  <span>
                    <span className="mono-label">SERVER PATH</span>
                    <code className="mono-break">{stats.output_path}</code>
                  </span>
                )}
              </div>
            </div>

            <div className="export-sheet__aside">
              <button
                type="button"
                className="btn btn--primary btn--full"
                onClick={onDownload}
              >
                <Download size={16} aria-hidden="true" />
                <span>Download processed video</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--full"
                onClick={onStartNew}
              >
                <ArrowUp size={15} aria-hidden="true" />
                <span>Process another video</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

