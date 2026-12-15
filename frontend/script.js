const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendButton");
const voiceBtn = document.getElementById("voiceButton");
const typingEl = document.getElementById("typingIndicator");

const modeTextBtn = document.getElementById("modeTextBtn");
const modeTalkBtn = document.getElementById("modeTalkBtn");
const exitTalkBtn = document.getElementById("exitTalkBtn");
const talkStage = document.getElementById("talkStage");
const textWorkspace = document.getElementById("textWorkspace");

const talkMicBtn = document.getElementById("talkMicBtn");
const simVoiceBtn = document.getElementById("simVoiceBtn");
const hudState = document.getElementById("hudState");
const waveLabel = document.getElementById("waveLabel");
const aiStateText = document.getElementById("aiStateText");
const ttsToggle = document.getElementById("ttsToggle");

const activeTopicBadge = document.getElementById("activeTopicBadge");
const topicListEl = document.getElementById("topicList");
const newChatBtn = document.getElementById("newChatBtn");

const menuToggleBtn = document.getElementById("menuToggleBtn");
const sidebarEl = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

// ============================================================
// CONFIGURACIÓN DE ENDPOINTS
// ============================================================
// Si sirves la web desde server.js en local, puedes usar "/api/chat" como puente;
// si abres el HTML directo o en otro hosting, apunta directo a Render.
const SHIR_BRAIN_CHAT_URL =
    window.SHIR_CHAT_URL ||
    (location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? "/api/chat"
        : "https://api-shir.onrender.com/api/chat");

const SHIR_BRIEFING_URL =
    window.SHIR_BRIEFING_URL || "/api/briefing";

const SHIR_IMAGE_URL =
    window.SHIR_IMAGE_URL || "/api/image";

// ============================================================
// 1. MENÚ MÓVIL
// ============================================================
function toggleSidebar(forceState) {
    if (!sidebarEl || !sidebarBackdrop) return;
    const shouldOpen = typeof forceState === "boolean"
        ? forceState
        : !sidebarEl.classList.contains("open");
    sidebarEl.classList.toggle("open", shouldOpen);
    sidebarBackdrop.classList.toggle("open", shouldOpen);
}

if (menuToggleBtn) {
    menuToggleBtn.onclick = () => toggleSidebar();
}
if (sidebarBackdrop) {
    sidebarBackdrop.onclick = () => toggleSidebar(false);
}

// ============================================================
// 2. ESPACIOS, HISTORIAL Y MEMORIA PERSISTENTE
// ============================================================
const STORAGE_KEY = "shir_ai_v2_2_store";
const DEFAULT_TOPICS = {
    "general": {
        name: "General",
        memorySummary: "",
        messages: [{ sender: "ai", text: "Hola. Soy Shir AI. ¿En qué trabajamos hoy?", emotionLabel: "Serena" }]
    },
    "looking-money": {
        name: "Looking Money",
        memorySummary: "",
        messages: [{ sender: "ai", text: "Espacio Looking Money listo.", emotionLabel: "Enfocada" }]
    },
    "shart-studios": {
        name: "ShArt Studios",
        memorySummary: "",
        messages: [{ sender: "ai", text: "Espacio ShArt Studios listo.", emotionLabel: "Entusiasta" }]
    },
    "idiomas": {
        name: "Inglés & Italiano",
        memorySummary: "",
        messages: [{ sender: "ai", text: "Espacio de idiomas listo. ¿Inglés o italiano?", emotionLabel: "Curiosa" }]
    }
};

let store = JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_TOPICS;
let currentTopic = store["general"] ? "general" : Object.keys(store)[0];
let simTimer = null;

function saveStore() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function renderTopics() {
    if (!topicListEl) return;
    topicListEl.innerHTML = "";
    Object.keys(store).forEach((key) => {
        const btn = document.createElement("button");
        btn.className = `chat-item ${key === currentTopic ? "active" : ""}`;
        btn.innerHTML = `<span class="topic-dot"></span> ${escapeHtml(store[key].name)}`;
        btn.onclick = () => switchTopic(key);
        topicListEl.appendChild(btn);
    });
}

function switchTopic(key) {
    if (!store[key]) return;
    currentTopic = key;
    if (activeTopicBadge) {
        activeTopicBadge.textContent = store[key].name;
    }
    renderTopics();
    renderMessages();
    if (window.innerWidth <= 760) {
        toggleSidebar(false);
    }
}

function detectTopicSwitch(text) {
    const match = text.match(/(?:trabajemos en|cambia a|cambiar a|moverme a|ir a|abre)\s+([a-zA-Z0-9áéíóúñ\s]+)/i);
    if (!match) return null;

    const raw = match[1].trim();
    const slug = raw.toLowerCase().replace(/\s+/g, "-");
    if (!slug) return null;

    if (!store[slug]) {
        const title = raw.charAt(0).toUpperCase() + raw.slice(1);
        store[slug] = {
            name: title,
            memorySummary: "",
            messages: [{ sender: "ai", text: `Espacio "${title}" activado.`, emotionLabel: "Curiosa" }]
        };
        saveStore();
    }
    switchTopic(slug);
    return store[slug].name;
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function formatMessageText(text) {
    const raw = String(text || "");
    const parts = raw.split(/```([\s\S]*?)```/g);
    let html = "";

    for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 1) {
            const codeContent = parts[i].replace(/^\w+\n/, "");
            html += `<pre class="code-block"><code>${escapeHtml(codeContent.trim())}</code></pre>`;
        } else if (parts[i]) {
            html += escapeHtml(parts[i]).replace(/\n/g, "<br>");
        }
    }
    return html;
}

function appendMessageDOM(sender, text, imageUrl = "", emotionLabel = "") {
    if (!messagesEl) return;
    const el = document.createElement("div");
    el.className = `message ${sender === "ai" ? "ai-message" : "user-message"}`;

    const avatar = sender === "ai" ? `<div class="message-avatar">SH</div>` : "";
    const label = sender === "ai" ? "Shir AI" : "Tú";
    const emotionBadge = (sender === "ai" && emotionLabel)
        ? ` <span class="emotion-badge" style="font-size:0.75em;opacity:0.82;margin-left:6px;">· ${escapeHtml(emotionLabel)}</span>`
        : "";
    const imageHtml = imageUrl
        ? `<div class="message-image"><img src="${escapeHtml(imageUrl)}" alt="Imagen generada por Shir AI" loading="lazy" /></div>`
        : "";

    el.innerHTML = `
        ${avatar}
        <div class="message-content">
            <span class="message-name">${label}${emotionBadge}</span>
            <p>${formatMessageText(text)}</p>
            ${imageHtml}
        </div>
    `;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderMessages() {
    if (!messagesEl) return;
    messagesEl.innerHTML = "";
    const list = store[currentTopic]?.messages || [];
    list.forEach((m) => appendMessageDOM(m.sender, m.text, m.imageUrl || "", m.emotionLabel || ""));
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

if (newChatBtn) {
    newChatBtn.onclick = () => {
        const name = prompt("Nombre del nuevo espacio:");
        if (!name || !name.trim()) return;
        const cleanName = name.trim();
        const slug = cleanName.toLowerCase().replace(/\s+/g, "-");
        if (!store[slug]) {
            store[slug] = {
                name: cleanName,
                memorySummary: "",
                messages: [{ sender: "ai", text: `Nuevo espacio "${cleanName}" creado.`, emotionLabel: "Curiosa" }]
            };
            saveStore();
        }
        switchTopic(slug);
    };
}

// ============================================================
// 3. ALTERNAR ENTRE MODO TEXTO Y MODO CHARLA
// ============================================================
function setMode(mode) {
    const isTalk = mode === "talk";
    if (talkStage) {
        talkStage.classList.toggle("active", isTalk);
        talkStage.setAttribute("aria-hidden", String(!isTalk));
    }
    if (textWorkspace) {
        textWorkspace.classList.toggle("hidden", isTalk);
    }
    if (modeTalkBtn) modeTalkBtn.classList.toggle("active", isTalk);
    if (modeTextBtn) modeTextBtn.classList.toggle("active", !isTalk);

    if (window.shirAvatarState) {
        window.shirAvatarState.active = isTalk;
    }

    if (aiStateText) {
        aiStateText.textContent = isTalk ? "● Modo Charla · Holograma activo" : "● Modo Texto · Lista";
    }
}

if (modeTextBtn) modeTextBtn.onclick = () => setMode("text");
if (exitTalkBtn) exitTalkBtn.onclick = () => setMode("text");
if (modeTalkBtn) modeTalkBtn.onclick = () => setMode("talk");

if (voiceBtn) {
    voiceBtn.onclick = () => {
        unlockSpeechSynthesis();
        setMode("talk");
        setHandsFreeMode(true, false);
        startListening(false);
    };
}

// ============================================================
// 4. ONDAS DE SONIDO Y COLOR EMOCIONAL DEL HOLOGRAMA
// ============================================================
const waveCanvas = document.getElementById("waveCanvas");
const wCtx = waveCanvas ? waveCanvas.getContext("2d") : null;
let micAnalyser = null;
let micData = null;
let phase = 0;

function getEmotionPalette(emotion = "serena") {
    switch ((emotion || "serena").toLowerCase()) {
        case "entusiasta":
            return {
                strokes: ["rgba(52, 211, 153, 0.92)", "rgba(16, 185, 129, 0.40)"],
                labelColor: "#34d399",
                hex: "#34d399"
            };
        case "curiosa":
            return {
                strokes: ["rgba(250, 204, 21, 0.90)", "rgba(245, 158, 11, 0.38)"],
                labelColor: "#facc15",
                hex: "#facc15"
            };
        case "empatica":
            return {
                strokes: ["rgba(244, 114, 182, 0.90)", "rgba(192, 132, 252, 0.40)"],
                labelColor: "#f472b6",
                hex: "#f472b6"
            };
        case "analitica":
            return {
                strokes: ["rgba(96, 165, 250, 0.95)", "rgba(99, 102, 241, 0.45)"],
                labelColor: "#60a5fa",
                hex: "#60a5fa"
            };
        default:
            return {
                strokes: ["rgba(56, 189, 248, 0.9)", "rgba(168, 85, 247, 0.45)"],
                labelColor: "#38bdf8",
                hex: "#38bdf8"
            };
    }
}

async function ensureMicAudio() {
    if (micAnalyser) return;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = audioCtx.createMediaStreamSource(stream);
        micAnalyser = audioCtx.createAnalyser();
        micAnalyser.fftSize = 128;
        src.connect(micAnalyser);
        micData = new Uint8Array(micAnalyser.frequencyBinCount);
    } catch (_) { }
}

function drawWaveform() {
    requestAnimationFrame(drawWaveform);
    if (!wCtx || !waveCanvas || !talkStage || !talkStage.classList.contains("active")) return;

    if (waveCanvas.width !== waveCanvas.clientWidth || waveCanvas.height !== waveCanvas.clientHeight) {
        waveCanvas.width = waveCanvas.clientWidth;
        waveCanvas.height = waveCanvas.clientHeight;
    }

    const w = waveCanvas.width;
    const h = waveCanvas.height;
    wCtx.clearRect(0, 0, w, h);

    const st = window.shirAvatarState || { isSpeaking: false, isListening: false, audioLevel: 0, emotion: "serena" };
    const emoPal = getEmotionPalette(st.emotion);
    st.emotionColor = emoPal.hex;
    let amp = 5;

    if (st.isListening) {
        if (waveLabel) {
            waveLabel.textContent = "ONDA DE VOZ · TÚ HABLANDO";
            waveLabel.style.color = "#fb7185";
        }
        if (micAnalyser && micData) {
            micAnalyser.getByteFrequencyData(micData);
            const avg = micData.reduce((a, b) => a + b, 0) / micData.length;
            amp = Math.max(10, avg * 0.65);
        } else {
            phase += 0.22;
            amp = 16 + Math.abs(Math.sin(phase)) * 18;
        }
        st.audioLevel = Math.min(1, amp / 42);
    } else if (st.isSpeaking) {
        const emoLabel = (st.emotion || "serena").toUpperCase();
        if (waveLabel) {
            waveLabel.textContent = `ONDA DE VOZ · SHIR AI (${emoLabel})`;
            waveLabel.style.color = emoPal.labelColor;
        }
        phase += 0.2;
        amp = 18 + Math.abs(Math.sin(phase * 1.4)) * 22;
        st.audioLevel = Math.min(1, amp / 42);
    } else {
        if (waveLabel) {
            waveLabel.textContent = handsFreeMode ? "MODO CHARLA · ESCUCHANDO" : "STANDBY · SINCRONIZADA";
            waveLabel.style.color = "#94a3b8";
        }
        phase += 0.04;
        amp = 4;
        st.audioLevel = 0;
    }

    const palette = st.isListening
        ? ["rgba(251, 113, 133, 0.9)", "rgba(244, 63, 94, 0.35)"]
        : emoPal.strokes;

    palette.forEach((stroke, i) => {
        wCtx.beginPath();
        wCtx.strokeStyle = stroke;
        wCtx.lineWidth = i === 0 ? 2.4 : 1.5;

        for (let x = 0; x <= w; x += 3) {
            const env = Math.sin((x / w) * Math.PI);
            const y = h / 2 + Math.sin((x / w) * Math.PI * 5 + phase + i * 1.1) * amp * env;
            if (x === 0) wCtx.moveTo(x, y);
            else wCtx.lineTo(x, y);
        }
        wCtx.stroke();
    });
}
drawWaveform();

// ============================================================
// 5. VOZ, MODO CHARLA CONTINUO, BARGE-IN Y EMOCIONES
// ============================================================
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let shirVoice = null;
let audioUnlocked = false;

let handsFreeMode = false;
let shouldResumeMicAfterSpeech = false;
let speechDebounceTimer = null;
let interimTranscript = "";
let finalTranscriptBuffer = "";

function loadShirVoice() {
    if (!("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;

    const preferredNames = [
        "Google español",
        "Microsoft Sabina",
        "Microsoft Helena",
        "Microsoft Laura",
        "Paulina",
        "Monica",
        "Mónica"
    ];

    shirVoice =
        voices.find(v => preferredNames.some(name => v.name.includes(name))) ||
        voices.find(v => v.lang && v.lang.toLowerCase().startsWith("es")) ||
        voices[0];
}

if ("speechSynthesis" in window) {
    loadShirVoice();
    window.speechSynthesis.onvoiceschanged = loadShirVoice;
}

function unlockSpeechSynthesis() {
    if (!("speechSynthesis" in window)) return;
    if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
    }
    if (audioUnlocked) return;
    try {
        const silent = new SpeechSynthesisUtterance("");
        silent.volume = 0;
        window.speechSynthesis.speak(silent);
        audioUnlocked = true;
    } catch (_) { }
}

function cleanTextForSpeech(text) {
    return String(text || "")
        .replace(/```[\s\S]*?```/g, " Te dejé el código en pantalla. ")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[*#_~]/g, "")
        .replace(/https?:\/\/\S+/g, "enlace")
        .replace(/\s+/g, " ")
        .trim();
}

function getEmotionProfile(emotion = "serena", emotionLabel = "") {
    switch ((emotion || "serena").toLowerCase()) {
        case "entusiasta":
            return { rate: 1.12, pitch: 1.14, badge: emotionLabel || "Entusiasta" };
        case "curiosa":
            return { rate: 1.07, pitch: 1.10, badge: emotionLabel || "Curiosa" };
        case "empatica":
            return { rate: 0.96, pitch: 1.00, badge: emotionLabel || "Empática" };
        case "analitica":
            return { rate: 1.02, pitch: 0.96, badge: emotionLabel || "Enfocada" };
        default:
            return { rate: 1.03, pitch: 1.04, badge: emotionLabel || "Serena" };
    }
}

function interruptShirSpeech(resumeMic = true) {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
    if (window.shirAvatarState) {
        window.shirAvatarState.isSpeaking = false;
    }
    if (resumeMic && handsFreeMode) {
        setTimeout(() => startListening(true), 180);
    } else if (hudState) {
        hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
    }
}

function setHandsFreeMode(enabled, announce = false) {
    handsFreeMode = Boolean(enabled);
    if (hudState) {
        hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
    }

    if (announce && ttsToggle && ttsToggle.checked) {
        speakReply(
            handsFreeMode
                ? "Modo charla activado. Habla normal, yo te sigo."
                : "Modo charla desactivado.",
            "curiosa",
            "Curiosa",
            false
        );
    }

    if (handsFreeMode && recognition && !(window.shirAvatarState && window.shirAvatarState.isSpeaking)) {
        startListening(true);
    } else if (!handsFreeMode && recognition) {
        shouldResumeMicAfterSpeech = false;
        clearTimeout(speechDebounceTimer);
        try { recognition.stop(); } catch (_) { }
    }
}

function handleVoiceControlCommands(text) {
    const clean = String(text || "").toLowerCase().trim();

    if (/\b(shir\s+)?(activa|activar|enciende)\s+(el\s+)?modo\s+charla\b/.test(clean)) {
        setHandsFreeMode(true, true);
        return "activate";
    }

    if (/\b(shir\s+)?(desactiva|desactivar|apaga|sal\s+del)\s+(el\s+)?modo\s+charla\b/.test(clean)) {
        setHandsFreeMode(false, true);
        return "deactivate";
    }

    if (/^(espera|para|detente|momento|cállate|callate|silencio)(\s+shir)?$/i.test(clean) ||
        /\b(cállate|callate|silencio)\s+shir\b/.test(clean)) {
        shouldResumeMicAfterSpeech = handsFreeMode;
        interruptShirSpeech(handsFreeMode);
        return "mute";
    }

    return null;
}

if (SpeechRec) {
    recognition = new SpeechRec();
    recognition.lang = "es-GT";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
        interimTranscript = "";
        finalTranscriptBuffer = "";
        if (talkMicBtn) {
            talkMicBtn.classList.add("listening");
            talkMicBtn.textContent = "🛑 Escuchando...";
        }
        if (hudState) {
            hudState.textContent = handsFreeMode ? "CHARLA · ESCUCHANDO" : "ESCUCHANDO TU VOZ";
        }
        if (window.shirAvatarState) {
            window.shirAvatarState.isListening = true;
            window.shirAvatarState.isSpeaking = false;
        }
    };

    recognition.onresult = (event) => {
        clearTimeout(speechDebounceTimer);
        let interim = "";
        let finalChunk = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalChunk += transcript + " ";
            } else {
                interim += transcript;
            }
        }

        if (finalChunk.trim()) {
            finalTranscriptBuffer = (finalTranscriptBuffer + " " + finalChunk).trim();
        }
        interimTranscript = interim.trim();

        const combined = (finalTranscriptBuffer + " " + interimTranscript).trim();
        if (inputEl && combined) {
            inputEl.value = combined;
        }

        speechDebounceTimer = setTimeout(() => {
            const phraseToSend = (finalTranscriptBuffer || interimTranscript || "").trim();
            finalTranscriptBuffer = "";
            interimTranscript = "";
            if (!phraseToSend) return;

            const cmd = handleVoiceControlCommands(phraseToSend);
            if (cmd) {
                if (inputEl) inputEl.value = "";
                return;
            }

            if (inputEl) inputEl.value = phraseToSend;
            sendMessage(true);
        }, 950);
    };

    recognition.onerror = (e) => {
        if (e.error !== "no-speech" && e.error !== "aborted") {
            console.warn("Aviso micrófono:", e.error);
        }
    };

    recognition.onend = () => {
        clearTimeout(speechDebounceTimer);
        const leftover = (finalTranscriptBuffer || interimTranscript || "").trim();
        finalTranscriptBuffer = "";
        interimTranscript = "";

        if (talkMicBtn) {
            talkMicBtn.classList.remove("listening");
            talkMicBtn.textContent = "🎤 Hablar ahora";
        }
        if (window.shirAvatarState) {
            window.shirAvatarState.isListening = false;
        }

        if (leftover && !handleVoiceControlCommands(leftover)) {
            if (inputEl) inputEl.value = leftover;
            sendMessage(true);
            return;
        }

        const isSpeaking = Boolean(window.shirAvatarState && window.shirAvatarState.isSpeaking);
        if (handsFreeMode && !isSpeaking) {
            setTimeout(() => {
                if (handsFreeMode && !(window.shirAvatarState && window.shirAvatarState.isSpeaking)) {
                    startListening(true);
                }
            }, 220);
        } else if (hudState) {
            hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
        }
    };
}

async function startListening(silentIfBusy = false) {
    unlockSpeechSynthesis();
    await ensureMicAudio();
    if (!recognition) {
        if (!silentIfBusy) alert("Usa Chrome o Edge para reconocimiento de voz.");
        return;
    }
    if (window.shirAvatarState && window.shirAvatarState.isSpeaking) {
        interruptShirSpeech(false);
    }
    try {
        recognition.start();
    } catch (_) {
        if (!silentIfBusy) {
            try { recognition.stop(); } catch (__) { }
        }
    }
}

if (talkMicBtn) {
    talkMicBtn.onclick = () => {
        // Barge-in manual: si Shir está hablando, la corta y te escucha al instante
        if (window.shirAvatarState && window.shirAvatarState.isSpeaking) {
            interruptShirSpeech(true);
            return;
        }
        if (!handsFreeMode) {
            setHandsFreeMode(true, false);
        } else {
            startListening(false);
        }
    };
}

if (simVoiceBtn) {
    simVoiceBtn.onclick = () => {
        unlockSpeechSynthesis();
        clearTimeout(simTimer);
        if (!window.shirAvatarState) return;
        window.shirAvatarState.isSpeaking = true;
        window.shirAvatarState.isListening = false;
        if (hudState) hudState.textContent = "SHIR AI HABLANDO";

        simTimer = setTimeout(() => {
            window.shirAvatarState.isSpeaking = false;
            if (hudState) hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
        }, 3200);
    };
}

function speakReply(text, emotion = "serena", emotionLabel = "", resumeMicAfter = true) {
    if (!ttsToggle || !ttsToggle.checked) return;
    if (!("speechSynthesis" in window)) {
        console.warn("Este navegador no soporta síntesis de voz.");
        return;
    }

    const spokenText = cleanTextForSpeech(text);
    if (!spokenText) return;

    if (!shirVoice) loadShirVoice();

    const profile = getEmotionProfile(emotion, emotionLabel);
    if (window.shirAvatarState) {
        window.shirAvatarState.emotion = emotion;
    }

    shouldResumeMicAfterSpeech = handsFreeMode && resumeMicAfter;

    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
    }

    const utter = new SpeechSynthesisUtterance(spokenText);
    if (shirVoice) {
        utter.voice = shirVoice;
        utter.lang = shirVoice.lang;
    } else {
        utter.lang = "es-MX";
    }
    utter.rate = profile.rate;
    utter.pitch = profile.pitch;
    utter.volume = 1.0;

    utter.onstart = () => {
        clearTimeout(speechDebounceTimer);
        if (recognition) {
            try { recognition.stop(); } catch (_) { }
        }
        if (hudState) hudState.textContent = `SHIR AI · ${profile.badge.toUpperCase()}`;
        if (window.shirAvatarState) {
            window.shirAvatarState.isSpeaking = true;
            window.shirAvatarState.isListening = false;
        }
    };

    utter.onend = () => {
        if (window.shirAvatarState) window.shirAvatarState.isSpeaking = false;
        if (shouldResumeMicAfterSpeech && handsFreeMode) {
            shouldResumeMicAfterSpeech = false;
            setTimeout(() => {
                if (handsFreeMode && !(window.shirAvatarState && window.shirAvatarState.isSpeaking)) {
                    startListening(true);
                }
            }, 250);
        } else if (hudState) {
            hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
        }
    };

    utter.onerror = (e) => {
        console.warn("Error al reproducir voz de Shir:", e.error);
        if (window.shirAvatarState) window.shirAvatarState.isSpeaking = false;
        if (shouldResumeMicAfterSpeech && handsFreeMode) {
            shouldResumeMicAfterSpeech = false;
            setTimeout(() => {
                if (handsFreeMode) startListening(true);
            }, 250);
        } else if (hudState) {
            hudState.textContent = handsFreeMode ? "MODO CHARLA ACTIVO" : "ESPERANDO VOZ";
        }
    };

    setTimeout(() => {
        window.speechSynthesis.speak(utter);
    }, 60);
}

if (ttsToggle) {
    ttsToggle.addEventListener("change", () => {
        if (!ttsToggle.checked && "speechSynthesis" in window) {
            shouldResumeMicAfterSpeech = false;
            window.speechSynthesis.cancel();
            if (window.shirAvatarState) window.shirAvatarState.isSpeaking = false;
        } else {
            unlockSpeechSynthesis();
        }
    });
}

// ============================================================
// 6. DETECCIÓN DE MODOS, BRIEFING MATUTINO, CHECKPOINTS Y DIÁLOGO
// ============================================================
function detectInteractionMode(text) {
    const t = String(text || "");

    if (/^(buenos\s+d[ií]as|buen\s+d[ií]a)\b/i.test(t)) {
        return "briefing";
    }
    if (/\b(checkpoint|resume\s+(la\s+sesi[oó]n|lo\s+que\s+hicimos|todo)|cierra\s+(el\s+)?espacio|qu[eé]\s+qued[oó]\s+pendiente)\b/i.test(t)) {
        return "checkpoint";
    }
    if (/\b(abogado\s+del\s+diablo|qu[eé]\s+falla|que\s+falla|critica\s+esta\s+idea|cuestiona\s+esto|puntos\s+d[eé]biles)\b/i.test(t)) {
        return "devil";
    }
    if (/\b(saca\s+tema|de\s+qu[eé]\s+hablamos|prop[oó]n\s+un\s+tema|estoy\s+aburrida)\b/i.test(t)) {
        return "topic_starter";
    }
    if (/\b(error|exception|stacktrace|cs\d{4}|typeerror|referenceerror|nullreference|bug|falla\s+en\s+este\s+c[oó]digo)\b/i.test(t) || /```/.test(t)) {
        return "debug";
    }
    if (/\b(c[oó]digo|programa|script|funci[oó]n|clase|html|css|javascript|js|c#|python|sql|genera\s+c[oó]digo|escribe\s+c[oó]digo)\b/i.test(t)) {
        return "code";
    }
    return "chat";
}

function detectImageRequest(text) {
    return /\b(genera una imagen|crea una imagen|haz una imagen|dibuja|ilustra|generar imagen|crear imagen|imagen de)\b/i.test(text);
}

async function obtenerBriefingMatutino() {
    try {
        const res = await fetch(SHIR_BRIEFING_URL);
        if (res.ok) {
            const data = await res.json();
            if (data && data.briefingText) {
                return data.briefingText;
            }
        }
    } catch (_) { }
    return "No se pudo consultar el feed en vivo; arma un saludo matutino con tu estilo, menciona que hoy toca revisar mercado de Bitcoin y dólar, noticias del país y del mundo, un dato de astronomía y un dato curioso random.";
}

async function pedirImagen(promptText) {
    const res = await fetch(SHIR_IMAGE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    const imgSrc = data.imageUrl || data.url || data.image || "";
    return {
        text: data.reply || data.mensaje || "Aquí tienes la imagen generada.",
        imageUrl: imgSrc,
        emotion: data.emotion || "entusiasta",
        emotionLabel: data.emotionLabel || "Entusiasta"
    };
}

async function pedirCerebro(promptParaModelo, mode) {
    const spaceObj = store[currentTopic] || { name: "General", memorySummary: "", messages: [] };
    const res = await fetch(SHIR_BRAIN_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            topic: currentTopic,
            topicName: spaceObj.name,
            mode: mode,
            message: promptParaModelo,
            memorySummary: spaceObj.memorySummary || "",
            history: (spaceObj.messages || []).slice(-12)
        })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
    }

    const reply = data.reply ?? data.respuesta ?? "";
    if (!reply) {
        throw new Error("El cerebro devolvió una respuesta vacía.");
    }

    const emotion = data.emotion || "serena";
    const emotionLabel = data.emotionLabel || getEmotionProfile(emotion).badge;
    return { reply, emotion, emotionLabel };
}

async function sendMessage(fromVoice = false) {
    if (!inputEl) return;
    const text = inputEl.value.trim();
    if (!text) return;

    const cmd = handleVoiceControlCommands(text);
    if (cmd) {
        inputEl.value = "";
        inputEl.style.height = "38px";
        return;
    }

    unlockSpeechSynthesis();

    inputEl.value = "";
    inputEl.style.height = "38px";

    const switched = detectTopicSwitch(text);
    const isImage = detectImageRequest(text);
    const mode = detectInteractionMode(text);

    if (!store[currentTopic]) {
        currentTopic = "general";
    }

    // Guarda el mensaje limpio del usuario en el historial visual
    store[currentTopic].messages.push({ sender: "user", text });
    appendMessageDOM("user", text);
    saveStore();

    if (typingEl) typingEl.style.display = "block";

    try {
        if (isImage) {
            const imgResult = await pedirImagen(text);
            if (typingEl) typingEl.style.display = "none";

            store[currentTopic].messages.push({
                sender: "ai",
                text: imgResult.text,
                imageUrl: imgResult.imageUrl,
                emotionLabel: imgResult.emotionLabel
            });
            appendMessageDOM("ai", imgResult.text, imgResult.imageUrl, imgResult.emotionLabel);
            saveStore();
            if (ttsToggle && ttsToggle.checked) {
                speakReply(imgResult.text, imgResult.emotion, imgResult.emotionLabel);
            } else if (handsFreeMode) {
                startListening(true);
            }
            return;
        }

        let promptParaModelo = text;
        if (mode === "briefing") {
            const briefingData = await obtenerBriefingMatutino();
            promptParaModelo = `${text}\n\n[Briefing matutino actualizado para Shirley. Preséntalo con tu estilo cercano, ágil y con criterio propio, cubriendo: 1) Noticias clave de Guatemala, 2) Noticias relevantes del mundo, 3) Precio de Bitcoin y dólar, 4) Astronomía, 5) Dato random curioso]\n${briefingData}`;
        }

        const { reply, emotion, emotionLabel } = await pedirCerebro(promptParaModelo, mode);
        if (typingEl) typingEl.style.display = "none";

        // Si fue checkpoint, guarda el resumen como memoria persistente del espacio
        if (mode === "checkpoint") {
            store[currentTopic].memorySummary = reply;
        }

        store[currentTopic].messages.push({
            sender: "ai",
            text: reply,
            emotionLabel
        });
        appendMessageDOM("ai", reply, "", emotionLabel);
        saveStore();

        if (ttsToggle && ttsToggle.checked) {
            speakReply(reply, emotion, emotionLabel);
        } else if (handsFreeMode) {
            startListening(true);
        }
    } catch (err) {
        console.error("Error al conectar con Shir AI:", err);
        if (typingEl) typingEl.style.display = "none";

        const aviso = switched
            ? `Listo, pasamos al espacio ${switched} (aviso de conexión: ${err.message}).`
            : `No pude obtener respuesta del cerebro (${err.message}). Verifica que ${SHIR_BRAIN_CHAT_URL} esté activo y respondiendo.`;

        store[currentTopic].messages.push({ sender: "ai", text: aviso, emotionLabel: "Enfocada" });
        appendMessageDOM("ai", aviso, "", "Enfocada");
        saveStore();
        if (handsFreeMode) {
            startListening(true);
        }
    }
}

if (sendBtn) sendBtn.onclick = () => sendMessage(false);

if (inputEl) {
    inputEl.addEventListener("input", () => {
        inputEl.style.height = "38px";
        inputEl.style.height = Math.min(inputEl.scrollHeight, 140) + "px";
    });

    inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage(false);
        }
    });
}

// Inicializar
renderTopics();
renderMessages();
setMode("text");