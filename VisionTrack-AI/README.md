# VisionTrack AI

**VisionTrack AI** is a web app that detects objects in a video and tracks each object as it moves from frame to frame.

Upload a video, run the AI pipeline, watch the processed video with boxes and tracking IDs right in your browser, and download the result.

Built as part of the CodeAlpha Artificial Intelligence Internship (Object Detection and Tracking Task).

---

## Screenshots

### Homepage — Overview of VisionTrack AI
![Homepage — Overview of VisionTrack AI](docs/images/homepage.png)

### Workspace — Upload and process videos
![Workspace — Upload and process videos](docs/images/workspace.png)

### Telemetry — View processing statistics and tracking results
![Telemetry — View processing statistics and tracking results](docs/images/telemetry.png)

---

## Key Features

- **Video upload with validation** — Drag and drop or browse for `.mp4`, `.avi`, `.mov`, or `.mkv` files (up to 50 MB) with real upload progress.
- **Object detection** — Finds objects (people, animals, everyday items from 80 COCO categories) in every frame using YOLOX-Nano on CPU.
- **Object tracking** — Assigns a consistent numeric ID to each detected object across frames using a custom SORT tracker.
- **In-browser video preview** — Streams the real processed H.264 MP4 straight from the backend using HTTP range requests, with a Blob fallback if direct streaming fails.
- **Real run statistics** — Shows frames processed, FPS, resolution, detected classes, and confirmed track IDs returned by the API (no fabricated counts or fake progress percentages).
- **One-click download** — Save the annotated MP4 directly to your computer.
- **Reproducible benchmark script** — Measures real inference speed and tracking continuity and saves results to JSON and CSV.

---

## How It Works

The app follows a two-step **tracking-by-detection** workflow:

1. **Detect each frame (YOLOX-Nano):** The detector scans one video frame at a time and draws rectangles (*bounding boxes*) around recognized objects along with a label and confidence score.
2. **Track across frames (custom SORT):** Detection alone forgets objects between frames. SORT connects boxes from one frame to the next so the same object keeps the same ID:
   - A **Kalman filter** predicts where each object is likely to move next (and limits sudden box-size jumps when someone bends down or moves quickly).
   - **IoU matching** (*Intersection over Union*) measures how much a predicted box overlaps a new detection.
   - The **Hungarian algorithm** picks the best one-to-one matches between existing tracks and new detections of the same class.
3. **Render and stream:** OpenCV draws the confirmed boxes, labels, and tracking IDs onto the video and saves an MP4 file for preview and download.

```mermaid
flowchart LR
    A["Upload Video (React UI)"] --> B["FastAPI Backend"]
    B --> C["YOLOX-Nano Detector (416x416, CPU)"]
    C --> D["Custom SORT Tracker (Kalman + Hungarian)"]
    D --> E["Annotated H.264 MP4"]
    E --> F["In-Browser Preview & Download"]
```

---

## Technologies Used

| Area | Tools |
| :--- | :--- |
| **Object Detection** | YOLOX-Nano (ONNX), ONNX Runtime (CPU), OpenCV |
| **Object Tracking** | Custom SORT (NumPy, SciPy Hungarian algorithm) |
| **Backend API** | FastAPI, Uvicorn, Python 3.11+ |
| **Frontend** | React 19, Vite 6, Lucide React, CSS |
| **Testing & Benchmarking** | pytest, custom Python benchmark script (JSON/CSV) |

---

## Project Structure

```text
CodeAlpha_ObjectDetectionAndTracking/
├── backend/
│   ├── app/
│   │   ├── tracking/
│   │   │   ├── kalman.py          # Predicts object position and box size
│   │   │   └── sort.py            # Matches detections to tracks across frames
│   │   ├── detector.py            # YOLOX-Nano ONNX object detector
│   │   ├── main.py                # FastAPI endpoints & validation
│   │   └── video_processor.py     # Video decode, detect, track, annotate, save
│   └── tests/
│       ├── test_api_and_pipeline.py
│       ├── test_kalman.py
│       └── test_sort.py
├── docs/
│   └── images/                    # README screenshots (homepage, workspace, telemetry)
├── evaluation/
│   ├── benchmark_results.json     # Detailed measured benchmark output
│   └── benchmark_summary.csv      # Compact table of measured results
├── frontend/
│   ├── src/
│   │   ├── components/            # UI sections (upload, controls, player, stats)
│   │   ├── services/api.js        # Backend API calls & streaming URLs
│   │   ├── styles/                # Design tokens and responsive CSS
│   │   ├── utils/format.js        # Validation and formatting helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js             # Proxies /api requests to FastAPI
├── models/
│   └── yolox_nano.onnx            # Pre-trained YOLOX-Nano model (~3.66 MB)
├── scripts/
│   ├── benchmark.py               # Reproducible speed & continuity benchmark
│   ├── record_video.py            # Optional webcam recorder helper
│   ├── test_detector.py           # Optional live webcam detection script
│   └── test_tracking.py           # Optional live webcam tracking script
├── .gitignore
├── pytest.ini
├── requirements.txt
└── README.md
```

---

## Installation and Setup (Windows)

### Prerequisites

- Windows 10 or 11 (PowerShell)
- Python 3.11 or newer
- Node.js 18 or newer (with `npm`)

### 1. Clone the repository and set up Python

```powershell
git clone <your-repo-url>
cd CodeAlpha_ObjectDetectionAndTracking
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Start the backend (FastAPI)

```powershell
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs are available at `http://127.0.0.1:8000/docs`.

### 3. Start the frontend (React + Vite)

Open a **second** terminal in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in your browser. Vite automatically forwards `/api/*` requests to `http://127.0.0.1:8000/*`.

### Optional: Production build

```powershell
cd frontend
npm run build
```

> **Note on the model file:** `models/yolox_nano.onnx` (~3.66 MB) is the YOLOX-Nano model from Megvii-BaseDetection/YOLOX (Apache-2.0 license). If you ever need to replace it, export or download the official ONNX weights and place them at `models/yolox_nano.onnx`.

---

## How to Use the Application

1. Check the status indicator in the top-right bar — it should say **API ONLINE**.
2. Go to **01 / Workspace**, drop or select a video (`.mp4`, `.avi`, `.mov`, or `.mkv`, max **50 MB**), and click **Upload video**.
3. Click **Start detection**. CPU processing time depends on video length and resolution (an elapsed timer runs while processing).
4. Watch the annotated video in **02 / Screening** — bounding boxes, labels, confidence scores, and tracking IDs are drawn by the backend.
5. Inspect the real processing stats in **03 / Telemetry**.
6. Download the processed MP4 from **02 / Screening** or **04 / Archive**.

### Backend API Endpoints

| Method | Path | What it does |
| :--- | :--- | :--- |
| `GET` | `/` | Returns API status |
| `GET` | `/health` | Health check used by the frontend status badge |
| `POST` | `/upload` | Uploads a video (`multipart/form-data`, field `file`, max 50 MB) |
| `POST` | `/process/{filename}` | Runs YOLOX-Nano + SORT and saves an annotated MP4 |
| `GET` | `/results/{filename}` | Streams/downloads the processed MP4 (supports HTTP `206` seeking) |

---

## Performance and Benchmark Results

All numbers below come from running `scripts/benchmark.py` on a real **383-frame, 1280×720, 14.46 FPS** single-person webcam clip using **CPU only** (`CPUExecutionProvider`, Python 3.11.9, 8 logical CPUs, 5 warm-up frames excluded).

Saved machine-readable outputs:
- `evaluation/benchmark_results.json`
- `evaluation/benchmark_summary.csv`

To re-run the benchmark on any video:

```powershell
.\.venv\Scripts\python.exe scripts/benchmark.py --video path/to/video.mp4 --label "my_test_clip"
```

### Detector FPS vs. End-to-End FPS

These two numbers measure different things:

| Measurement | Result | What it measures |
| :--- | :---: | :--- |
| **Detector-only speed** | **50.97 FPS** (`19.62 ms/frame` avg) | Running YOLOX-Nano (`416×416`) on frames already in memory (median `18.27 ms`, P95 `28.75 ms`). |
| **End-to-end processing speed** | **36.96 FPS** (`10.362 s` total) | The full job: reading the video, detecting, tracking, drawing boxes, and encoding the H.264 MP4 (**2.56× faster than real time** for a 14.46 FPS video). |

### Tracking Stability (Before vs. After Tuning)

Early tests produced **7 IDs** for a single person because YOLOX sometimes drew two nested boxes around the same person (one tight, one full-frame). Lowering **NMS** (*Non-Maximum Suppression*, which removes duplicate overlapping boxes) from `0.45` to `0.30`, raising **min_hits** from `2` to `3`, increasing **max_age** from `5` to `15`, pruning short-lived tentative tracks faster, and damping extreme Kalman box-size velocities made tracking much steadier:

| Metric | Before | After |
| :--- | :---: | :---: |
| Confirmed track IDs | `7` (`[1, 2, 4, 5, 6, 7, 8]`) | **`2` (`[3, 4]`)** |
| Nested duplicate detection frames | `10` | **`1`** |
| Visible tracked frames | `371` | `368` (3 fewer at startup due to `min_hits=3`) |
| Longest continuous ID | Split across IDs `1`, `6`, `7` | **`ID 3`: frames 8–383 (`98.64%` of visible frames)** |
| Empty detection frames | `9` (max gap: `3` frames) | `9` (max gap: `3` frames) |

> **Important note:** `ID 3` and `ID 4` are two *tracking IDs*, **not** two people. `ID 4` appeared briefly (5 frames, `247–252`) during a deep crouch when the box shrank sharply; **`ID 3` survived and automatically resumed at frame `256`**.

---

## Tests

Run all automated backend tests from the project root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend/tests
```

Latest result: **`22 passed in 3.69s`** (covering Kalman filtering, SORT association, class consistency, tentative track pruning, detector preprocessing, and API validation).

---

## Known Limitations

- **No ground-truth accuracy scores:** Because the local test clip has no manually labeled ground truth, standard tracking metrics like **MOTA, MOTP, IDF1, precision, and recall** are not reported.
- **Crowded overlap trade-off:** Using `NMS = 0.30` removes duplicate boxes on one person, but it can also drop one detection when two real people of the same class overlap heavily (`IoU > 0.30`).
- **Motion-only tracking:** SORT does not recognize visual appearance. If an object is fully hidden for a long time or changes direction sharply, it may receive a new ID.
- **CPU-only processing:** Video processing runs synchronously on CPU inside the request handler, so the UI shows elapsed time instead of a percentage bar.
- **Video codec across platforms:** Windows uses OpenCV's Media Foundation H.264 encoder for browser playback; Linux/macOS environments without an H.264 encoder fall back to `mp4v` (still downloadable, though inline browser playback may vary).
- **Optional webcam script:** `scripts/test_tracking.py` imports from `app.detector` and needs `PYTHONPATH=backend` when run directly.
