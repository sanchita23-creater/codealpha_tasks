
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.video_processor import process_video

app = FastAPI(
    title="VisionTrack AI",
    description="AI-powered object detection and tracking API",
    version="1.0.0"
)

BASE_DIR = Path(__file__).resolve().parents[2]

UPLOAD_DIR = BASE_DIR / "data" / "uploads"
OUTPUT_DIR = BASE_DIR / "results"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 50 * 1024 * 1024

ALLOWED_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv"}


@app.get("/")
def root():
    return {
        "message": "Welcome to VisionTrack AI API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "VisionTrack AI"
    }


@app.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    extension = Path(file.filename or "").suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format. Use MP4, AVI, MOV or MKV."
        )

    unique_filename = f"{uuid4().hex}{extension}"
    destination = UPLOAD_DIR / unique_filename

    total_size = 0

    try:
        with destination.open("wb") as video_file:
            while chunk := await file.read(1024 * 1024):
                total_size += len(chunk)

                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Video exceeds the 50 MB upload limit."
                    )

                video_file.write(chunk)

    except HTTPException:
        destination.unlink(missing_ok=True)
        raise

    except Exception:
        destination.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Could not save the uploaded video."
        )

    finally:
        await file.close()

    return {
        "message": "Video uploaded successfully",
        "filename": unique_filename,
        "size_bytes": total_size,
        "size_mb": round(total_size / (1024 * 1024), 2)
    }


@app.post("/process/{filename}")
def process_uploaded_video(filename: str):
    if Path(filename).name != filename:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename."
        )

    input_path = UPLOAD_DIR / filename

    if not input_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Uploaded video not found."
        )

    output_filename = f"processed_{Path(filename).stem}.mp4"
    output_path = OUTPUT_DIR / output_filename

    try:
        statistics = process_video(input_path, output_path)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc)
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Video processing failed."
        ) from exc

    return {
        "message": "Video processed successfully",
        "output_filename": output_filename,
        "statistics": statistics
    }


@app.get("/results/{filename}")
def get_processed_video(filename: str):
    if Path(filename).name != filename:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename."
        )

    video_path = OUTPUT_DIR / filename

    if not video_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Processed video not found."
        )

    return FileResponse(
        path=video_path,
        media_type="video/mp4",
        filename=filename
    )