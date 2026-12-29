import { useCallback, useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import UploadWorkspace from './components/UploadWorkspace.jsx'
import ProcessingPanel from './components/ProcessingPanel.jsx'
import DetectionViewer from './components/DetectionViewer.jsx'
import AnalyticsLedger from './components/AnalyticsLedger.jsx'
import ResultsSummary from './components/ResultsSummary.jsx'
import Footer from './components/Footer.jsx'
import {
  checkBackendHealth,
  fetchProcessedVideoBlob,
  getResultDownloadUrl,
  getResultStreamUrl,
  processUploadedVideo,
  uploadVideo,
} from './services/api.js'
import { validateVideoFile } from './utils/format.js'

const SECTION_IDS = ['workspace', 'screening', 'analytics', 'export']

export default function App() {
  // Backend health state
  const [healthStatus, setHealthStatus] = useState('checking')
  const [healthMessage, setHealthMessage] = useState('Checking backend connection…')

  // Upload state
  const [selectedFile, setSelectedFile] = useState(null)
  const [validationError, setValidationError] = useState(null)
  const [uploadStatus, setUploadStatus] = useState('idle') // idle | uploading | uploaded | error
  const [uploadProgress, setUploadProgress] = useState({ loaded: 0, total: 0, percent: 0 })
  const [uploadError, setUploadError] = useState(null)
  const [uploadedInfo, setUploadedInfo] = useState(null)

  // Processing state
  const [processStatus, setProcessStatus] = useState('idle') // idle | processing | done | error
  const [processError, setProcessError] = useState(null)
  const [result, setResult] = useState(null)
  const processingLockRef = useRef(false)

  // Result video source state (streams via HTTP 206 first, falls back to Blob URL)
  const [videoUrl, setVideoUrl] = useState(null)
  const [videoSourceMode, setVideoSourceMode] = useState('idle') // idle | stream | blob
  const [videoAttempt, setVideoAttempt] = useState(0)
  const [videoLoading, setVideoLoading] = useState(false)
  const [videoError, setVideoError] = useState(null)
  const blobUrlRef = useRef(null)
  const videoAbortRef = useRef(null)

  // Active section highlight
  const [activeSection, setActiveSection] = useState('workspace')

  const revokeBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
  }, [])

  const clearVideoSource = useCallback(() => {
    if (videoAbortRef.current) {
      videoAbortRef.current.abort()
      videoAbortRef.current = null
    }
    revokeBlobUrl()
    setVideoUrl(null)
    setVideoSourceMode('idle')
    setVideoLoading(false)
    setVideoError(null)
  }, [revokeBlobUrl])

  useEffect(() => {
    return () => {
      if (videoAbortRef.current) {
        videoAbortRef.current.abort()
        videoAbortRef.current = null
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [])

  const runHealthCheck = useCallback(async () => {
    setHealthStatus('checking')
    try {
      const data = await checkBackendHealth()
      setHealthStatus('online')
      setHealthMessage(`${data.service || 'VisionTrack AI'} — ${data.status || 'healthy'}`)
    } catch (error) {
      setHealthStatus('offline')
      setHealthMessage(error.message || 'Backend unreachable')
    }
  }, [])

  useEffect(() => {
    runHealthCheck()
    const interval = window.setInterval(runHealthCheck, 30000)
    return () => window.clearInterval(interval)
  }, [runHealthCheck])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id)
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    )

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [])

  const loadVideoViaStream = useCallback(
    (outputFilename) => {
      clearVideoSource()
      if (!outputFilename) return
      setVideoSourceMode('stream')
      setVideoAttempt((n) => n + 1)
      setVideoUrl(getResultStreamUrl(outputFilename))
    },
    [clearVideoSource]
  )

  const loadVideoViaBlob = useCallback(
    async (outputFilename) => {
      if (!outputFilename) return
      if (videoAbortRef.current) {
        videoAbortRef.current.abort()
      }
      const controller = new AbortController()
      videoAbortRef.current = controller

      revokeBlobUrl()
      setVideoLoading(true)
      setVideoError(null)
      setVideoUrl(null)

      try {
        const blob = await fetchProcessedVideoBlob(outputFilename, controller.signal)
        if (controller.signal.aborted) return
        const nextUrl = URL.createObjectURL(blob)
        blobUrlRef.current = nextUrl
        setVideoSourceMode('blob')
        setVideoUrl(nextUrl)
      } catch (error) {
        if (error?.name === 'AbortError' || controller.signal.aborted) return
        setVideoSourceMode('idle')
        setVideoError(error.message || 'Failed to load processed video.')
      } finally {
        if (videoAbortRef.current === controller) {
          videoAbortRef.current = null
          setVideoLoading(false)
        }
      }
    },
    [revokeBlobUrl]
  )

  const handleFileSelect = (file) => {
    setSelectedFile(file)
    setUploadError(null)
    setProcessError(null)
    setUploadedInfo(null)
    setUploadStatus('idle')
    setUploadProgress({ loaded: 0, total: 0, percent: 0 })
    setProcessStatus('idle')
    setResult(null)
    clearVideoSource()

    const error = validateVideoFile(file)
    setValidationError(error)
  }

  const handleClearFile = () => {
    setSelectedFile(null)
    setValidationError(null)
    setUploadError(null)
    setUploadStatus('idle')
    setUploadProgress({ loaded: 0, total: 0, percent: 0 })
    setUploadedInfo(null)
    setProcessStatus('idle')
    setProcessError(null)
    setResult(null)
    clearVideoSource()
  }

  const handleUpload = async () => {
    if (!selectedFile || validationError || uploadStatus === 'uploading') return

    setUploadStatus('uploading')
    setUploadError(null)
    setUploadProgress({ loaded: 0, total: selectedFile.size, percent: 0 })

    try {
      const data = await uploadVideo(selectedFile, {
        onProgress: (progress) => setUploadProgress(progress),
      })
      setUploadedInfo(data)
      setUploadStatus('uploaded')
      setHealthStatus('online')
      setHealthMessage('VisionTrack AI — healthy')
    } catch (error) {
      setUploadStatus('error')
      setUploadError(error.message || 'Upload failed.')
    }
  }

  const handleProcess = async () => {
    if (!uploadedInfo?.filename || processingLockRef.current) return

    processingLockRef.current = true
    setProcessStatus('processing')
    setProcessError(null)
    clearVideoSource()

    try {
      const data = await processUploadedVideo(uploadedInfo.filename)
      setResult(data)
      setProcessStatus('done')

      if (data?.output_filename) {
        loadVideoViaStream(data.output_filename)
        const screeningEl = document.getElementById('screening')
        if (screeningEl) {
          screeningEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }
    } catch (error) {
      setProcessStatus('error')
      setProcessError(error.message || 'Video processing failed.')
    } finally {
      processingLockRef.current = false
    }
  }

  const handleDownload = () => {
    const filename = result?.output_filename
    if (!filename) return

    const anchor = document.createElement('a')
    anchor.href = getResultDownloadUrl(filename)
    anchor.download = filename
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  }

  const handleStartNew = () => {
    handleClearFile()
    const workspaceEl = document.getElementById('workspace')
    if (workspaceEl) {
      workspaceEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="app-shell">
      <Navbar
        healthStatus={healthStatus}
        healthMessage={healthMessage}
        onRefreshHealth={runHealthCheck}
        activeSection={activeSection}
      />

      <main>
        <Hero hasResult={Boolean(result)} />

        {/* Section 01 — Upload & Processing Workspace */}
        <section id="workspace" className="section section--workspace">
          <div className="container">
            <header className="section-head">
              <div className="section-head__meta">
                <span className="section-num">01</span>
                <span className="section-kicker">INGEST &amp; INFERENCE WORKSPACE</span>
              </div>
              <div className="section-head__row">
                <h2 className="section-title">Stage footage &amp; run tracking</h2>
                <p className="section-note">
                  Two-step verified pipeline: <code>POST /upload</code> →{' '}
                  <code>POST /process/&#123;filename&#125;</code>
                </p>
              </div>
            </header>

            <div className="workspace-grid">
              <div className="workspace-grid__primary">
                <div className="sub-header">
                  <span className="mono-label">STAGE A · VIDEO UPLOAD</span>
                  <span className="sub-header__hint">Multipart · Max 50 MB</span>
                </div>
                <UploadWorkspace
                  selectedFile={selectedFile}
                  uploadedInfo={uploadedInfo}
                  uploadStatus={uploadStatus}
                  uploadProgress={uploadProgress}
                  uploadError={uploadError}
                  validationError={validationError}
                  isProcessing={processStatus === 'processing'}
                  backendOffline={healthStatus === 'offline'}
                  onFileSelect={handleFileSelect}
                  onUpload={handleUpload}
                  onClearFile={handleClearFile}
                />
              </div>

              <div className="workspace-grid__secondary">
                <ProcessingPanel
                  uploadedInfo={uploadedInfo}
                  processStatus={processStatus}
                  processError={processError}
                  result={result}
                  onProcess={handleProcess}
                  onReset={handleClearFile}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 02 — Screening Room / Video Player */}
        <DetectionViewer
          result={result}
          videoUrl={videoUrl}
          videoSourceMode={videoSourceMode}
          videoAttempt={videoAttempt}
          videoLoading={videoLoading}
          videoError={videoError}
          onDownload={handleDownload}
          onRetryVideo={() => result?.output_filename && loadVideoViaStream(result.output_filename)}
          onFallbackToBlob={() => result?.output_filename && loadVideoViaBlob(result.output_filename)}
        />

        {/* Section 03 — Analytics / Telemetry Ledger */}
        <AnalyticsLedger result={result} />

        {/* Section 04 — Results & Archive */}
        <ResultsSummary
          result={result}
          onDownload={handleDownload}
          onStartNew={handleStartNew}
        />
      </main>

      <Footer />
    </div>
  )
}

