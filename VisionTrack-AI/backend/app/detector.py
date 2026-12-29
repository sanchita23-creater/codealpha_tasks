
import cv2
import numpy as np
import onnxruntime as ort


COCO_CLASSES = [
    "person", "bicycle", "car", "motorcycle", "airplane",
    "bus", "train", "truck", "boat", "traffic light",
    "fire hydrant", "stop sign", "parking meter", "bench",
    "bird", "cat", "dog", "horse", "sheep", "cow",
    "elephant", "bear", "zebra", "giraffe", "backpack",
    "umbrella", "handbag", "tie", "suitcase", "frisbee",
    "skis", "snowboard", "sports ball", "kite", "baseball bat",
    "baseball glove", "skateboard", "surfboard",
    "tennis racket", "bottle", "wine glass", "cup", "fork",
    "knife", "spoon", "bowl", "banana", "apple", "sandwich",
    "orange", "broccoli", "carrot", "hot dog", "pizza",
    "donut", "cake", "chair", "couch", "potted plant",
    "bed", "dining table", "toilet", "tv", "laptop",
    "mouse", "remote", "keyboard", "cell phone",
    "microwave", "oven", "toaster", "sink", "refrigerator",
    "book", "clock", "vase", "scissors", "teddy bear",
    "hair drier", "toothbrush"
]


class YOLOXDetector:

    def __init__(
        self,
        model_path="models/yolox_nano.onnx",
        confidence_threshold=0.35,
        nms_threshold=0.45
    ):
        self.input_size = 416
        self.confidence_threshold = confidence_threshold
        self.nms_threshold = nms_threshold

        self.session = ort.InferenceSession(
            model_path,
            providers=["CPUExecutionProvider"]
        )

        self.input_name = self.session.get_inputs()[0].name

        self.strides = [8, 16, 32]
        self.grids, self.expanded_strides = self._create_grids()

        print("YOLOX-Nano initialized successfully.")

    def _create_grids(self):
        grids = []
        expanded_strides = []

        for stride in self.strides:
            grid_size = self.input_size // stride

            xv, yv = np.meshgrid(
                np.arange(grid_size),
                np.arange(grid_size)
            )

            grid = np.stack((xv, yv), axis=2)
            grid = grid.reshape(1, -1, 2)

            grids.append(grid)

            expanded_strides.append(
                np.full(
                    (1, grid.shape[1], 1),
                    stride
                )
            )

        return (
            np.concatenate(grids, axis=1).astype(np.float32),
            np.concatenate(expanded_strides, axis=1).astype(np.float32)
        )

    def preprocess(self, frame):
        original_height, original_width = frame.shape[:2]

        ratio = min(
            self.input_size / original_height,
            self.input_size / original_width
        )

        resized_width = int(original_width * ratio)
        resized_height = int(original_height * ratio)

        resized = cv2.resize(
            frame,
            (resized_width, resized_height),
            interpolation=cv2.INTER_LINEAR
        )

        canvas = np.full(
            (self.input_size, self.input_size, 3),
            114,
            dtype=np.uint8
        )

        canvas[:resized_height, :resized_width] = resized

        tensor = canvas.transpose(2, 0, 1)
        tensor = np.expand_dims(tensor, axis=0)
        tensor = np.ascontiguousarray(tensor, dtype=np.float32)

        return tensor, ratio

    def postprocess(self, predictions, ratio, original_shape):
        predictions = predictions.copy()

        # Decode YOLOX grid coordinates.
        predictions[:, :2] = (
            predictions[:, :2] + self.grids[0]
        ) * self.expanded_strides[0]

        predictions[:, 2:4] = (
            np.exp(predictions[:, 2:4])
            * self.expanded_strides[0]
        )

        objectness = predictions[:, 4]
        class_scores = predictions[:, 5:]

        scores = objectness[:, None] * class_scores

        class_ids = np.argmax(scores, axis=1)
        confidence = np.max(scores, axis=1)

        valid = confidence >= self.confidence_threshold

        if not np.any(valid):
            return []

        boxes = predictions[valid, :4]
        confidence = confidence[valid]
        class_ids = class_ids[valid]

        # Convert center coordinates to top-left coordinates.
        boxes_xywh = np.zeros_like(boxes)

        boxes_xywh[:, 0] = boxes[:, 0] - boxes[:, 2] / 2
        boxes_xywh[:, 1] = boxes[:, 1] - boxes[:, 3] / 2
        boxes_xywh[:, 2] = boxes[:, 2]
        boxes_xywh[:, 3] = boxes[:, 3]

        # Undo image resizing.
        boxes_xywh /= ratio

        height, width = original_shape[:2]
        detections = []

        # Class-wise Non-Maximum Suppression.
        for class_id in np.unique(class_ids):
            indices = np.where(class_ids == class_id)[0]

            class_boxes = boxes_xywh[indices]
            class_confidences = confidence[indices]

            keep = cv2.dnn.NMSBoxes(
                class_boxes.tolist(),
                class_confidences.tolist(),
                self.confidence_threshold,
                self.nms_threshold
            )

            if len(keep) == 0:
                continue

            for local_index in np.asarray(keep).flatten():
                x, y, w, h = class_boxes[local_index]

                x1 = max(0, int(round(x)))
                y1 = max(0, int(round(y)))
                x2 = min(width, int(round(x + w)))
                y2 = min(height, int(round(y + h)))

                if x2 <= x1 or y2 <= y1:
                    continue

                detections.append({
                    "box": [x1, y1, x2, y2],
                    "confidence": float(
                        class_confidences[local_index]
                    ),
                    "class_id": int(class_id),
                    "class_name": COCO_CLASSES[int(class_id)]
                })

        return detections

    def detect(self, frame):
        tensor, ratio = self.preprocess(frame)

        outputs = self.session.run(
            None,
            {self.input_name: tensor}
        )

        predictions = outputs[0][0]

        return self.postprocess(
            predictions,
            ratio,
            frame.shape
        )

    def draw_detections(self, frame, detections):
        for detection in detections:
            x1, y1, x2, y2 = detection["box"]

            name = detection["class_name"]
            confidence = detection["confidence"]

            label = f"{name}: {confidence:.2f}"

            cv2.rectangle(
                frame,
                (x1, y1),
                (x2, y2),
                (0, 255, 0),
                2
            )

            cv2.putText(
                frame,
                label,
                (x1, max(y1 - 10, 20)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 255, 0),
                2
            )

        return frame
