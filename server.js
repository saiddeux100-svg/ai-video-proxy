const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 3000;

const DEFAULT_PROVIDER = process.env.HF_PROVIDER || "fal-ai";
const DEFAULT_MODEL = process.env.HF_MODEL || "Wan-AI/Wan2.1-I2V-14B-480P-Diffusers";
const VIDEO_API_URL = process.env.VIDEO_API_URL || "";

app.use(cors());
app.use(express.json());

function normalizeModelId(provider, rawModel) {
  const cleanModel = (rawModel || "").trim();
  if (provider === "fal-ai" && cleanModel.startsWith("fal-ai/")) {
    return cleanModel.replace(/^fal-ai\//, "");
  }
  return cleanModel;
}

app.get("/", (req, res) => {
  const normalizedModel = normalizeModelId(DEFAULT_PROVIDER, DEFAULT_MODEL);
  res.json({
    ok: true,
    service: "ai-video-proxy",
    provider: DEFAULT_PROVIDER,
    model: normalizedModel,
    customEndpoint: Boolean(VIDEO_API_URL)
  });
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

    const provider = (req.body.provider || DEFAULT_PROVIDER).trim();
    const model = normalizeModelId(provider, req.body.model || DEFAULT_MODEL);
    const aspectRatio = req.body.aspectRatio || "1:1";
    const prompt = (req.body.prompt || "Smooth walking motion of the sneaker with natural lighting").trim();
    const mime = req.file.mimetype || "image/jpeg";
    const base64Image = imageBuffer.toString("base64");
    const dataUri = `data:${mime};base64,${base64Image}`;

    const targetUrl =
      VIDEO_API_URL || `https://router.huggingface.co/${provider}/models/${model}`;

    const bodyPayload = {
      image_url: dataUri,
      prompt: `${prompt}, aspect ratio ${aspectRatio}`,
      aspect_ratio: aspectRatio
    };

    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(bodyPayload)
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({
        error: `فشل الطلب (${response.status}): ${errText} [url: ${targetUrl}]`
      });
    }

    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const jsonData = await response.json();
      const videoUrl =
        jsonData.videoUrl ||
        jsonData.video_url ||
        (jsonData.video && jsonData.video.url) ||
        jsonData.url ||
        (Array.isArray(jsonData) && jsonData[0] && (jsonData[0].url || jsonData[0].video_url));

      if (videoUrl) {
        return res.json({ videoUrl });
      }
      return res.status(502).json({ error: "تم استلام استجابة JSON بدون رابط فيديو واضح" });
    }

    const arrayBuffer = await response.arrayBuffer();
    const videoBase64 = Buffer.from(arrayBuffer).toString("base64");
    const videoMime = contentType.includes("video/") ? contentType : "video/mp4";
    return res.json({ videoUrl: `data:${videoMime};base64,${videoBase64}` });
  } catch (err) {
    return res.status(500).json({ error: err.message || "خطأ داخلي في الخادم" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
Update server.js
