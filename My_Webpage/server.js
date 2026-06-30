import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import "./db.js"; // Initialize database connection
import authRouter from "./routes/auth.js";
import chatsRouter from "./routes/chats.js";
import documentRouter from "./routes/document.js";
import filesystemRouter from "./routes/filesystem.js";
import dbExplorerRouter from "./routes/dbExplorer.js";
import projectGenRouter from "./routes/projectGen.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Mount API routes
app.use("/api/auth", authRouter);
app.use("/api/chats", chatsRouter);
app.use("/api/document", documentRouter);
app.use("/api/filesystem", filesystemRouter);
app.use("/api/db", dbExplorerRouter);
app.use("/api/project", projectGenRouter);

// Serve static frontend files
app.use(express.static(__dirname));

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "sk-admin...xyz";

app.post("/api/ask", async (req, res) => {
    const userMessage = req.body.message;

    try {
        const response = await fetch("https://api.openai.com/v1/responses", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                model: "gpt-4.1",
                input: userMessage
            })
        });

        const data = await response.json();
        res.json({ answer: data.output[0].content[0].text });

    } catch (error) {
        res.status(500).json({ answer: "Server error: " + error.message });
    }
});

// Image Generation Endpoint
app.post("/api/generate", async (req, res) => {
    const { prompt, size } = req.body;
    if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
    }

    let width = 512;
    let height = 512;
    if (size && size.includes("x")) {
        const parts = size.split("x");
        width = parseInt(parts[0]) || 512;
        height = parseInt(parts[1]) || 512;
    }

    try {
        // Detect if a real OpenAI API key is set
        if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "sk-admin...xyz" && !process.env.OPENAI_API_KEY.includes("...")) {
            const response = await fetch("https://api.openai.com/v1/images/generations", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: "dall-e-3",
                    prompt: prompt,
                    n: 1,
                    size: size && ["1024x1024", "1024x1792", "1792x1024"].includes(size) ? size : "1024x1024"
                })
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error?.message || "OpenAI DALL-E error");
            }

            const data = await response.json();
            const imageUrl = data.data[0].url;

            const imgRes = await fetch(imageUrl);
            const arrayBuffer = await imgRes.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            const base64 = `data:image/png;base64,${buffer.toString("base64")}`;

            return res.json({ images: [base64] });
        }

        // Fallback: Pollinations.ai (stable, free, high quality)
        const seed1 = Math.floor(Math.random() * 1000000);
        const seed2 = Math.floor(Math.random() * 1000000);
        
        const url1 = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed1}&nologo=true`;
        const url2 = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed2}&nologo=true`;

        const fetchImageBase64 = async (url) => {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Failed to fetch image stream");
            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            return `data:image/jpeg;base64,${buffer.toString("base64")}`;
        };

        const [img1, img2] = await Promise.all([
            fetchImageBase64(url1).catch(() => null),
            fetchImageBase64(url2).catch(() => null)
        ]);

        const images = [img1, img2].filter(Boolean);
        if (images.length === 0) {
            throw new Error("Could not retrieve generated images");
        }

        res.json({ images });

    } catch (error) {
        res.status(500).json({ error: "Image generation failed: " + error.message });
    }
});

// Fallback to index.html for frontend routing
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(3000, () => console.log("Server running on port 3000"));




