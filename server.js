const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ ok: true, service: "ai-video-proxy" });
});

app.post("/api/generate-video", upload.single("image"), async (req, res) => {
  try {
    const apiKey = process.env.VIDEO_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "VIDEO_API_KEY غير مضبوط على الخادم" });
    }

    const aspectRatio = req.body.aspectRatio || "1:1";
    const prompt = req.body.prompt || "";
    const imageBuffer = req.file ? req.file.buffer : null;

    if (!imageBuffer) {
      return res.status(400).json({ error: "لم يتم استلام ملف الصورة" });
    }

    return res.status(501).json({
      error: "تم استلام الطلب بنجاح، أضف استدعاء خدمة توليد الفيديو داخل /api/generate-video"
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "خطأ داخلي في الخادم" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
