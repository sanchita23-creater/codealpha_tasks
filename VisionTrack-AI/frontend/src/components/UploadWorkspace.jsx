import { useRef, useState } from 'react'
import {
  Upload,
  FileVideo,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowUpRight,
} from 'lucide-react'
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_MB,
  formatBytes,
  getFileExtension,
} from '../utils/format.js'

export default function UploadWorkspace({
  selectedFile,
  uploadedInfo,
  uploadStatus,
  uploadProgress,
  uploadError,
  validationError,
  isProcessing,
  backendOffline,
  onFileSelect,
  onUpload,
  onClearFile,
}) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)

  const isUploading = uploadStatus === 'uploading'
  const isUploaded = uploadStatus === 'uploaded' && Boolean(uploadedInfo)
  const acceptAttr = ALLOWED_EXTENSIONS.join(',')

  const handleDragEnter = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isUploading && !isProcessing) setIsDragging(true)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isUploading && !isProcessing && !isDragging) setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (event.currentTarget.contains(event.relatedTarget)) return
    setIsDragging(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    if (isUploading || isProcessing) return
    const file = event.dataTransfer?.files?.[0]
    if (file) onFileSelect(file)
  }

  const handleInputChange = (event) => {
    const file = event.target.files?.[0]
    if (file) onFileSelect(file)
    // Reset so selecting the same file again still triggers onChange
    event.target.value = ''
  }

  const openPicker = () => {
    if (!isUploading && !isProcessing) {
      inputRef.current?.click()
    }
  }

  const activeError = validationError || uploadError
  const fileExt = selectedFile ? getFileExtension(selectedFile.name).replace('.', '').toUpperCase() : ''

  return (
    <div className="upload-module">
      <div
        className={`dropzone ${isDragging ? 'is-dragging' : ''} ${
          isUploaded ? 'is-uploaded' : ''
        } ${activeError ? 'has-error' : ''}`}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <span className="tick tick--tl" aria-hidden="true" />
        <span className="tick tick--tr" aria-hidden="true" />
        <span className="tick tick--bl" aria-hidden="true" />
        <span className="tick tick--br" aria-hidden="true" />

        <input
          ref={inputRef}
          type="file"
          accept={acceptAttr}
          className="sr-only"
          onChange={handleInputChange}
          aria-label="Choose a video file to upload"
          disabled={isUploading || isProcessing}
        />

        {!selectedFile ? (
          <div className="dropzone__empty">
            <div className="dropzone__icon" aria-hidden="true">
              <Upload size={22} strokeWidth={1.6} />
            </div>
            <h3 className="dropzone__title">
              Drop source footage here
            </h3>
            <p className="dropzone__subtitle">
              or browse from your computer to stage it for YOLOX-Nano inference.
            </p>
            <div className="dropzone__cta">
              <button
                type="button"
                className="btn btn--outline"
                onClick={openPicker}
              >
                <span>Browse files</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="dropzone__constraints">
              Accepted: <strong>MP4, AVI, MOV, MKV</strong> · Limit: <strong>{MAX_FILE_SIZE_MB} MB</strong>
            </p>
          </div>
        ) : (
          <div className="dropzone__file">
            <div className="file-card">
              <div className="file-card__icon" aria-hidden="true">
                <FileVideo size={22} strokeWidth={1.6} />
              </div>
              <div className="file-card__body">
                <div className="file-card__name" title={selectedFile.name}>
                  {selectedFile.name}
                </div>
                <div className="file-card__meta">
                  <span>{formatBytes(selectedFile.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{fileExt || 'VIDEO'}</span>
                  {selectedFile.type && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedFile.type}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={onClearFile}
                disabled={isUploading || isProcessing}
                aria-label="Remove selected file"
                title="Remove file"
              >
                <X size={16} />
              </button>
            </div>

            {isUploading && (
              <div className="upload-progress" role="status" aria-live="polite">
                <div className="upload-progress__row">
                  <span className="mono-label">UPLOADING TO POST /upload</span>
                  <span className="mono-value">{uploadProgress?.percent ?? 0}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-track__bar"
                    style={{ width: `${uploadProgress?.percent ?? 0}%` }}
                  />
                </div>
                {uploadProgress?.total > 0 && (
                  <p className="upload-progress__bytes">
                    {formatBytes(uploadProgress.loaded)} of {formatBytes(uploadProgress.total)} transferred
                  </p>
                )}
              </div>
            )}

            {isUploaded && (
              <div className="inline-notice inline-notice--success" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <strong>Upload confirmed.</strong> Stored on server as{' '}
                  <code>{uploadedInfo.filename}</code> ({uploadedInfo.size_mb} MB). Ready for processing.
                </div>
              </div>
            )}

            <div className="dropzone__actions">
              {!isUploaded ? (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={onUpload}
                  disabled={isUploading || isProcessing || Boolean(validationError)}
                >
                  <Upload size={15} aria-hidden="true" />
                  <span>{isUploading ? 'Uploading video…' : 'Upload video'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={openPicker}
                  disabled={isProcessing}
                >
                  <span>Replace file</span>
                </button>
              )}

              {!isUploaded && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={openPicker}
                  disabled={isUploading || isProcessing}
                >
                  <span>Choose different file</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {activeError && (
        <div className="inline-notice inline-notice--error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      )}

      {backendOffline && !activeError && (
        <div className="inline-notice inline-notice--warn" role="status">
          <AlertCircle size={16} aria-hidden="true" />
          <span>
            FastAPI backend at <code>127.0.0.1:8000</code> appears offline. Start the server before uploading or processing.
          </span>
        </div>
      )}
    </div>
  )
}

