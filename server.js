const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 3000;

const HF_MODEL = process.env.HF_MODEL || "Wan-AI/Wan2.1-I2V-14B-480P";

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ ok: true, service: "ai-video-proxy", model: HF_MODEL });
});

app.post("/api/generate-video", upload.single("image"), async (req, res) => {
  try {
    const token = process.env.HF_TOKEN || process.env.VIDEO_API_KEY;
    if (!token) {
      return res.status(500).json({ error: "مفتاح HF_TOKEN أو VIDEO_API_KEY غير مضبوط على الخادم" });
    }

    const imageBuffer = req.file ? req.file.buffer : null;
    if (!imageBuffer) {
      return res.status(400).json({ error: "لم يتم استلام ملف الصورة" });
    }

    const aspectRatio = req.body.aspectRatio || "1:1";
    const prompt = (req.body.prompt || "Smooth dynamic product motion with clean lighting").trim();
    const base64Image = imageBuffer.toString("base64");

    const response = await fetch(
      `https://router.huggingface.co/hf-inference/models/${HF_MODEL}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          inputs: base64Image,
          parameters: {
            prompt: `${prompt}, aspect ratio ${aspectRatio}`,
            aspect_ratio: aspectRatio
          }
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({
        error: `فشل طلب Hugging Face (${response.status}): ${errText}`
      });
    }

    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const jsonData = await response.json();
      const videoUrl =
        jsonData.videoUrl ||
        jsonData.video_url ||
        jsonData.url ||
        (Array.isArray(jsonData) && jsonData[0] && (jsonData[0].url || jsonData[0].video_url));

      if (videoUrl) {
        return res.json({ videoUrl });
      }
      return res.status(502).json({ error: "تم استلام استجابة JSON بدون رابط فيديو واضح" });
    }

    const arrayBuffer = await response.arrayBuffer();
    const videoBase64 = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = contentType.includes("video/") ? contentType : "video/mp4";
    const videoDataUrl = `data:${mimeType};base64,${videoBase64}`;

    return res.json({ videoUrl: videoDataUrl });
  } catch (err) {
    return res.status(500).json({ error: err.message || "خطأ داخلي في الخادم" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
