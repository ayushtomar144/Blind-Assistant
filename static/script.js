const video = document.getElementById("camera");
const statusText = document.getElementById("status");
const toggleBtn = document.getElementById("toggleBtn");

let lastSpoken = "";
let stream = null;
let detectionInterval = null;
let isDetecting = true;

// Start the camera
navigator.mediaDevices.getUserMedia({ video: true })
  .then(mediaStream => {
    stream = mediaStream;
    video.srcObject = mediaStream;
    statusText.innerText = "Camera started. Detecting objects...";
    startDetection();
  })
  .catch(err => {
    statusText.innerText = "Camera access denied or unavailable.";
    console.error("Camera error:", err);
  });

// Start detection interval
function startDetection() {
  detectionInterval = setInterval(captureAndSend, 2000);
  toggleBtn.innerText = "Stop Detection";
  isDetecting = true;
}

// Stop detection interval
function stopDetection() {
  clearInterval(detectionInterval);
  toggleBtn.innerText = "Start Detection";
  isDetecting = false;
  statusText.innerText = "Detection paused.";
}

// Toggle detection
toggleBtn.addEventListener("click", () => {
  isDetecting ? stopDetection() : startDetection();
});

// Capture image and send
function captureAndSend() {
  if (video.videoWidth === 0 || video.videoHeight === 0) return;

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(blob => {
    if (!blob) return;

    const formData = new FormData();
    formData.append("image", blob, "frame.jpg");

    fetch("/detect", {
      method: "POST",
      body: formData
    })
    .then(response => response.json())
    .then(data => {
      if (data.detections) {
        let spokenParts = [];

       let anyCritical = false;

data.detections.forEach(d => {
  const box = d.box;
  const name = d.name;

  const area = box.width * box.height;
  let distance = area > 150000 ? "very close" : area > 80000 ? "close" : "far";

  const xCenter = box.x + box.width / 2;
  const frameWidth = video.videoWidth;
  let direction = xCenter < frameWidth / 3 ? "left"
                  : xCenter > 2 * frameWidth / 3 ? "right" : "center";

  // 👉 Add to message
  spokenParts.push(`${name} on your ${direction}, ${distance}`);

  // 🟠 Vibration trigger on "very close" objects
  if (distance === "very close") {
    anyCritical = true;
  }
});

// 🔔 Trigger vibration if critical object found
if (anyCritical && "vibrate" in navigator) {
  navigator.vibrate([100, 50, 100]); // short pattern
}

// Speak only unique detections
if (spokenParts.length > 0) {
  const message = spokenParts.join(", ");
  if (message !== lastSpoken) {
    speakText(message);
    lastSpoken = message;
    statusText.innerText = message;
  }
}
      }
    })
    .catch(err => {
      console.error("Detection error:", err);
      statusText.innerText = "Error: " + err.message;
    });
  }, "image/jpeg");
}

// Text-to-Speech function
function speakText(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.2; // Faster speech
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}
