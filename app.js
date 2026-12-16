let sceneConfig = {
  shape: "icosahedron",
  color: "#00f5d4",
  secondaryColor: "#8b5cf6",
  motion: "pulse",
  speed: 1.0,
  scale: 1.0,
  count: 14,
  wireframe: false,
  particles: true
};

let isPlaying = true;
let autoOrbit = true;
let apiKey = "";
try { apiKey = localStorage.getItem("motion_ai_gemini_key") || ""; } catch (e) {}

const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2800);
}

function syncUIWithConfig() {
  document.getElementById("slider-speed").value = sceneConfig.speed;
  document.getElementById("val-speed").textContent = `${Number(sceneConfig.speed).toFixed(1)}x`;
  document.getElementById("slider-scale").value = sceneConfig.scale;
  document.getElementById("val-scale").textContent = `${Number(sceneConfig.scale).toFixed(1)}`;
  document.getElementById("json-editor").value = JSON.stringify(sceneConfig, null, 2);

  const wfBtn = document.getElementById("btn-wireframe");
  wfBtn.textContent = sceneConfig.wireframe ? "مفعّل" : "معطّل";
  wfBtn.className = sceneConfig.wireframe
    ? "px-2.5 py-1 rounded-lg bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-semibold text-cyan-200"
    : "px-2.5 py-1 rounded-lg glass-light text-[11px] font-semibold text-slate-300";

  document.getElementById("mode-badge").textContent = apiKey ? "وضع Gemini AI النشط" : "الوضع المحلي الذكي (مجاني)";
}

document.getElementById("prompt-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("prompt-input");
  const text = input.value.trim();
  if (!text) return;
  const btn = document.getElementById("btn-generate");
  btn.disabled = true;
  btn.style.opacity = "0.6";
  sceneConfig = await generateWithAI(text, sceneConfig, apiKey, () => {
    showToast("تعذر الاتصال بـ Gemini، تم استخدام المحلل المحلي");
  });
  buildScene(sceneConfig, syncUIWithConfig);
  showToast("تم تحديث المشهد بنجاح ✨");
  btn.disabled = false;
  btn.style.opacity = "1";
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const prompt = btn.getAttribute("data-prompt");
    document.getElementById("prompt-input").value = prompt;
    sceneConfig = await generateWithAI(prompt, sceneConfig, apiKey);
    buildScene(sceneConfig, syncUIWithConfig);
  });
});

const drawer = document.getElementById("side-drawer");
document.getElementById("btn-toggle-json").addEventListener("click", () => drawer.classList.toggle("hidden"));
document.getElementById("btn-close-drawer").addEventListener("click", () => drawer.classList.add("hidden"));

document.getElementById("slider-speed").addEventListener("input", (e) => {
  sceneConfig.speed = parseFloat(e.target.value);
  syncUIWithConfig();
});
document.getElementById("slider-scale").addEventListener("input", (e) => {
  sceneConfig.scale = parseFloat(e.target.value);
  syncUIWithConfig();
});
document.getElementById("btn-wireframe").addEventListener("click", () => {
  sceneConfig.wireframe = !sceneConfig.wireframe;
  buildScene(sceneConfig, syncUIWithConfig);
});
document.getElementById("btn-orbit").addEventListener("click", (e) => {
  autoOrbit = !autoOrbit;
  e.target.textContent = autoOrbit ? "مفعّل" : "معطّل";
});
document.getElementById("btn-apply-json").addEventListener("click", () => {
  try {
    const parsed = JSON.parse(document.getElementById("json-editor").value);
    sceneConfig = { ...sceneConfig, ...parsed };
    buildScene(sceneConfig, syncUIWithConfig);
    showToast("تم تطبيق كود الـ JSON");
  } catch (err) {
    showToast("خطأ في صيغة الـ JSON");
  }
});

document.getElementById("btn-play-pause").addEventListener("click", () => {
  isPlaying = !isPlaying;
  const icon = document.getElementById("icon-play-pause");
  icon.setAttribute("data-lucide", isPlaying ? "pause" : "play");
  lucide.createIcons();
});

const modal = document.getElementById("settings-modal");
document.getElementById("btn-settings").addEventListener("click", () => {
  document.getElementById("input-api-key").value = apiKey;
  modal.classList.remove("hidden");
  modal.classList.add("flex");
});
document.getElementById("btn-close-modal").addEventListener("click", () => {
  modal.classList.add("hidden");
  modal.classList.remove("flex");
});
document.getElementById("btn-save-key").addEventListener("click", () => {
  apiKey = document.getElementById("input-api-key").value.trim();
  try { localStorage.setItem("motion_ai_gemini_key", apiKey); } catch (e) {}
  syncUIWithConfig();
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  showToast(apiKey ? "تم حفظ مفتاح Gemini AI" : "تم تفعيل الوضع المحلي المجاني");
});
document.getElementById("btn-clear-key").addEventListener("click", () => {
  apiKey = "";
  document.getElementById("input-api-key").value = "";
  try { localStorage.removeItem("motion_ai_gemini_key"); } catch (e) {}
  syncUIWithConfig();
  showToast("تم مسح المفتاح والعودة للوضع المحلي");
});

let mediaRecorder = null;
let recordedChunks = [];
document.getElementById("btn-record").addEventListener("click", () => {
  const label = document.getElementById("rec-label");
  const dot = document.getElementById("rec-dot");
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    label.textContent = "تسجيل";
    dot.classList.remove("animate-ping");
    return;
  }
  try {
    const stream = renderer.domElement.captureStream(30);
    mediaRecorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    recordedChunks = [];
    mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "motion-ai-scene.webm";
      a.click();
      URL.revokeObjectURL(url);
      showToast("تم حفظ الفيديو بصيغة WebM 🎬");
    };
    mediaRecorder.start();
    label.textContent = "إيقاف";
    dot.classList.add("animate-ping");
    showToast("بدأ تسجيل المشهد...");
  } catch (err) {
    showToast("التسجيل غير مدعوم في هذا المتصفح");
  }
});

lucide.createIcons();
buildScene(sceneConfig, syncUIWithConfig);
startAnimationLoop(() => ({ sceneConfig, isPlaying, autoOrbit }));
