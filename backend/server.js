const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const CEREBRO_URL = process.env.SHIR_BRAIN_URL || "https://api-shir.onrender.com/api/chat";

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname)));

const DATOS_RANDOM = [
    "Los pulpos tienen tres corazones y su sangre es azul porque usa cobre (hemocianina) en lugar de hierro.",
    "Las moscas tienen unas 15,000 papilas gustativas en las patas: literalmente prueban en qué se paran.",
    "En Venus un día dura más que un año: tarda más en girar sobre su eje que en dar la vuelta al Sol.",
    "Las nutrias marinas se toman de las manos al dormir para no separarse con la corriente.",
    "La miel natural nunca se echa a perder: se han encontrado vasijas de miel comestible de más de 3,000 años.",
    "Los tiburones existen en la Tierra desde hace más tiempo que los árboles y que los anillos de Saturno.",
    "Tu cerebro genera suficiente electricidad como para encender un foco LED pequeño."
];

const DATOS_ASTRONOMIA = [
    "La luz del Sol tarda unos 8 minutos y 20 segundos en llegar a la Tierra; cuando lo ves, ves cómo era hace 8 minutos.",
    "En el centro de la Vía Láctea está Sagitario A*, un agujero negro supermasivo con 4 millones de veces la masa del Sol.",
    "Júpiter actúa como un escudo gravitacional del sistema solar interior, desviando muchos cometas y asteroides.",
    "En la Nebulosa de Orión se están formando cientos de estrellas y sistemas planetarios nuevos ahora mismo.",
    "Las estrellas de neutrones son tan densas que una cucharadita de su material pesaría miles de millones de toneladas."
];

function limpiarXml(str) {
    return String(str || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
}

async function obtenerTitularesRss(url, limite = 5) {
    try {
        const res = await fetch(url, {
            headers: { "User-Agent": "ShirAI-Briefing/1.0" },
            signal: AbortSignal.timeout(5500)
        });
        if (!res.ok) return [];
        const xml = await res.text();
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, limite);
        return items
            .map(m => {
                const titleMatch = m[1].match(/<title>([\s\S]*?)<\/title>/i);
                return titleMatch ? limpiarXml(titleMatch[1]) : "";
            })
            .filter(Boolean);
    } catch {
        return [];
    }
}

async function obtenerMercados() {
    let btcText = "No disponible en este momento";
    let usdGtqText = "Alrededor de Q7.66 por dólar";

    try {
        const btcRes = await fetch(
            "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true",
            { signal: AbortSignal.timeout(5000) }
        );
        if (btcRes.ok) {
            const btcData = await btcRes.json();
            const price = btcData?.bitcoin?.usd;
            const change = btcData?.bitcoin?.usd_24h_change;
            if (price) {
                const signo = change >= 0 ? "+" : "";
                const varStr = typeof change === "number" ? ` (${signo}${change.toFixed(2)}% en 24h)` : "";
                btcText = `$${Number(price).toLocaleString("en-US")} USD${varStr}`;
            }
        }
    } catch { }

    try {
        const fxRes = await fetch("https://open.er-api.com/v6/latest/USD", {
            signal: AbortSignal.timeout(5000)
        });
        if (fxRes.ok) {
            const fxData = await fxRes.json();
            const gtq = fxData?.rates?.GTQ;
            if (gtq) {
                usdGtqText = `Q${Number(gtq).toFixed(2)} quetzales por 1 dólar`;
            }
        }
    } catch { }

    return { btcText, usdGtqText };
}

// Estado rápido del puente
app.get("/api/health", (req, res) => {
    res.json({ ok: true, bridge: "Shir AI Server", brainUrl: CEREBRO_URL });
});

// Briefing matutino en vivo ("buenos días Shir")
app.get("/api/briefing", async (req, res) => {
    try {
        const [mercados, noticiasGt, noticiasMundo, noticiasAstro] = await Promise.all([
            obtenerMercados(),
            obtenerTitularesRss("https://news.google.com/rss?hl=es-419&gl=GT&ceid=GT:es-419", 5),
            obtenerTitularesRss("https://news.google.com/rss/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0JtVnpMVFF4T1NnQVAB?hl=es-419&gl=GT&ceid=GT:es-419", 6),
            obtenerTitularesRss("https://news.google.com/rss/search?q=astronomia+OR+NASA+OR+telescopio&hl=es-419&gl=GT&ceid=GT:es-419", 2)
        ]);

        const astro = noticiasAstro.length
            ? noticiasAstro.join(" | ")
            : DATOS_ASTRONOMIA[Math.floor(Math.random() * DATOS_ASTRONOMIA.length)];
        const randomFact = DATOS_RANDOM[Math.floor(Math.random() * DATOS_RANDOM.length)];

        const fechaHoy = new Date().toLocaleDateString("es-GT", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "America/Guatemala"
        });

        const briefingText = [
            `Fecha actual: ${fechaHoy}`,
            `Mercados hoy: Bitcoin = ${mercados.btcText} | Dólar = ${mercados.usdGtqText}`,
            `Noticias relevantes de Guatemala:\n${noticiasGt.length ? noticiasGt.map(n => `- ${n}`).join("\n") : "- Sin titulares cargados ahora mismo"}`,
            `Noticias relevantes del mundo:\n${noticiasMundo.length ? noticiasMundo.map(n => `- ${n}`).join("\n") : "- Sin titulares globales cargados ahora mismo"}`,
            `Astronomía: ${astro}`,
            `Dato random del día: ${randomFact}`
        ].join("\n\n");

        return res.json({ ok: true, briefingText });
    } catch (err) {
        return res.status(500).json({ ok: false, error: err.message });
    }
});

// Puente de diálogo, memoria y emociones hacia el cerebro en C#
app.post("/api/chat", async (req, res) => {
    try {
        const { message, mensaje, mode, topic, topicName, history, memorySummary } = req.body || {};
        const texto = (message || mensaje || "").trim();

        if (!texto) {
            return res.status(400).json({ error: "El mensaje está vacío." });
        }

        const response = await fetch(CEREBRO_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: texto,
                mode: mode || "chat",
                topic: topic || "general",
                topicName: topicName || "General",
                history: Array.isArray(history) ? history : [],
                memorySummary: memorySummary || ""
            })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error || `Error del cerebro (HTTP ${response.status})`
            });
        }

        const reply = data.reply ?? data.respuesta ?? "";
        return res.json({
            reply,
            respuesta: reply,
            emotion: data.emotion || "serena",
            emotionLabel: data.emotionLabel || "Serena"
        });
    } catch (err) {
        return res.status(500).json({ error: `Fallo al conectar con el cerebro: ${err.message}` });
    }
});

// Ruta base para generación de imágenes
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