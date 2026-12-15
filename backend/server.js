const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const CEREBRO_URL = process.env.SHIR_BRAIN_URL || "https://api-shir.onrender.com/api/chat";

app.use(express.json({ limit: "2mb" }));

// Sirve tu interfaz web (ajusta la ruta si tu index.html está en otra carpeta)
app.use(express.static(path.join(__dirname)));

// Estado rápido del puente
app.get("/api/health", (req, res) => {
    res.json({ ok: true, bridge: "Shir AI Server", brainUrl: CEREBRO_URL });
});

// Puente de diálogo y generación de código hacia el cerebro en C#
app.post("/api/chat", async (req, res) => {
    try {
        const { message, mensaje, mode } = req.body || {};
        const texto = (message || mensaje || "").trim();

        if (!texto) {
            return res.status(400).json({ error: "El mensaje está vacío." });
        }

        const promptFinal =
            mode === "code"
                ? `Genera código claro, funcional y bien comentado para esto. Evita explicaciones largas:\n${texto}`
                : texto;

        const response = await fetch(CEREBRO_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: promptFinal })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error || `Error del cerebro (HTTP ${response.status})`
            });
        }

        const reply = data.reply ?? data.respuesta ?? "";
        return res.json({ reply, respuesta: reply });
    } catch (err) {
        return res.status(500).json({ error: `Fallo al conectar con el cerebro: ${err.message}` });
    }
});

// Ruta base para generación de imágenes (lista para conectar tu modelo de imagen)
app.post("/api/image", async (req, res) => {
    const { prompt } = req.body || {};
    if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: "Falta la descripción de la imagen." });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
        return res.status(501).json({
            error: "Configura GEMINI_API_KEY en el entorno del servidor para activar la generación de imágenes."
        });
    }

    return res.status(501).json({
        error: "Endpoint /api/image listo: conecta aquí el modelo de generación de imágenes que elijas."
    });
});

app.listen(PORT, () => {
    console.log(`Shir AI puente corriendo en http://localhost:${PORT}`);
});