import express from "express";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import cors from "cors";
import fetch from "node-fetch";
import nodemailer from "nodemailer";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

// In-memory history storage
let historyStore = [];

// Favicon fix
app.get("/favicon.ico", (req, res) => res.status(204));

// =============================
// POST /api/generate
// =============================
app.post("/api/generate", async (req, res) => {
  try {
    const { transcript, prompt, options } = req.body;

    if (!transcript || !prompt) {
      return res.status(400).json({ error: "transcript and prompt are required" });
    }

    // Call AI model
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        messages: [
          { role: "user", content: `${prompt}\n\nTranscript:\n${transcript}` }
        ],
        ...(options ? { options } : {}),
      }),
    });

    const data = await response.json();

    if (data.error) {
      console.error("AI API error:", data.error);
      return res.status(500).json({ error: data.error.message || "AI API error" });
    }

    if (!data.choices || !data.choices.length || !data.choices[0].message) {
      return res.status(500).json({ error: "Invalid response from AI model" });
    }

    const summary = data.choices[0].message.content || "";

    // Save to history
    const record = {
      id: Date.now(),
      transcript,
      summary,
      prompt,
      createdAt: new Date()
    };
    historyStore.push(record);

    res.json({ summary, structure: {} });
  } catch (err) {
    console.error("Unexpected error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// =============================
// POST /api/send-email
// =============================
app.post("/api/send-email", async (req, res) => {
  try {
    const { summary, subject = "Summary", recipients } = req.body;

    if (!summary || !recipients || !Array.isArray(recipients)) {
      return res.status(400).json({ error: "summary and recipients (array) are required" });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: recipients.join(","),
      subject,
      text: summary,
    });

    res.json({ success: true, message: "Email sent successfully" });
  } catch (err) {
    console.error("Email Error:", err);
    res.status(500).json({ error: err.message || "Failed to send email" });
  }
});

// =============================
// POST /api/history
// =============================
app.post("/api/history", (req, res) => {
  const { transcript, summary, prompt } = req.body;

  if (!transcript || !summary || !prompt) {
    return res.status(400).json({ error: "transcript, summary and prompt are required" });
  }

  const record = {
    id: Date.now(),
    transcript,
    summary,
    prompt,
    createdAt: new Date()
  };

  historyStore.push(record);

  res.json({ success: true, record });
});

// =============================
// GET /api/history
// =============================
app.get("/api/history", (req, res) => {
  res.json(historyStore);
});

// =============================
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
