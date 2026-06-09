from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import torch
from PIL import Image
import os

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)

# Load model
model = torch.hub.load(os.path.abspath('yolov5'), 'custom', path='yolov5s.pt', source='local')
model.eval()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/detect', methods=['POST'])
def detect():
    if 'image' not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    try:
        file = request.files['image']
        img = Image.open(file.stream).convert('RGB')
        results = model(img)
        detections = results.pandas().xyxy[0]

        if detections.empty:
            return jsonify({"detections": []}), 200

        frame_width, frame_height = img.size
        objects = []

        for _, row in detections.iterrows():
            xmin, ymin, xmax, ymax = int(row['xmin']), int(row['ymin']), int(row['xmax']), int(row['ymax'])
            width = xmax - xmin
            height = ymax - ymin

            obj = {
                "name": row['name'],
                "confidence": round(float(row['confidence']), 3),
                "box": {
                    "x": xmin,
                    "y": ymin,
                    "width": width,
                    "height": height
                }
            }
            objects.append(obj)

        return jsonify({"detections": objects}), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)
