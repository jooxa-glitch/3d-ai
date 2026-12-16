// Smart Local AI Parser + Optional Gemini API
function localParsePrompt(text, currentConfig) {
  const p = text.toLowerCase();
  const next = { ...currentConfig };

  if (/مكعب|cube|box/.test(p)) next.shape = "cube";
  else if (/كرة|كورة|sphere|ball/.test(p)) next.shape = "sphere";
  else if (/حلق|تورس|دائر|ring|torus/.test(p)) next.shape = "torus";
  else if (/هرم|مخروط|pyramid|cone/.test(p)) next.shape = "pyramid";
  else if (/موج|شبك|grid|wave/.test(p)) next.shape = "wave";
  else if (/كريستال|جوه|crystal|gem|ico/.test(p)) next.shape = "icosahedron";

  if (/نط|قفز|ارتد|bounce|jump/.test(p)) next.motion = "bounce";
  else if (/نبض|ينبض|تنبض|pulse|beat/.test(p)) next.motion = "pulse";
  else if (/موج|تموج|wave/.test(p)) next.motion = "wave";
  else if (/مدار|طير|orbit|fly/.test(p)) next.motion = "orbit";
  else if (/انفج|تشتت|explode|burst/.test(p)) next.motion = "explode";
  else if (/لف|دور|spin|rotate/.test(p)) next.motion = "spin";

  if (/نيون|تركواز|سماوي|neon|cyan/.test(p)) {
    next.color = "#00f5d4";
    next.secondaryColor = "#3b82f6";
  } else if (/ذهب|أصفر|اصفر|برتقالي|gold|yellow|orange/.test(p)) {
    next.color = "#fbbf24";
    next.secondaryColor = "#f97316";
  } else if (/أرجوان|بنفسج|موف|purple|violet/.test(p)) {
    next.color = "#a855f7";
    next.secondaryColor = "#ec4899";
  } else if (/ورد|بمبي|pink|rose/.test(p)) {
    next.color = "#ec4899";
    next.secondaryColor = "#8b5cf6";
  } else if (/أحمر|نار|red|fire/.test(p)) {
    next.color = "#ef4444";
    next.secondaryColor = "#f59e0b";
  } else if (/أزرق|ازرق|blue/.test(p)) {
    next.color = "#3b82f6";
    next.secondaryColor = "#06b6d4";
  } else if (/أخضر|اخضر|green|emerald/.test(p)) {
    next.color = "#10b981";
    next.secondaryColor = "#00f5d4";
  }

  if (/سريع|بسرعة|fast|quick/.test(p)) next.speed = 2.2;
  else if (/بطي|بهدوء|سلاسة|slow|calm/.test(p)) next.speed = 0.7;

  if (/شبك|سلك|wireframe/.test(p)) next.wireframe = true;
  else if (/صلب|معدن|solid/.test(p)) next.wireframe = false;

  return next;
}

async function generateWithAI(promptText, currentConfig, apiKey, onFallback) {
  if (!apiKey) {
    return localParsePrompt(promptText, currentConfig);
  }
  const sysPrompt = `Convert this motion graphics description into ONLY valid JSON with keys: shape (one of: cube, sphere, torus, pyramid, icosahedron, wave), color (hex), secondaryColor (hex), motion (one of: spin, bounce, pulse, wave, orbit, explode), speed (0.3 to 3.0), scale (0.5 to 1.8), count (1 to 20), wireframe (boolean), particles (boolean). User description: "${promptText}"`;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: sysPrompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    if (!res.ok) throw new Error("API error");
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(raw);
    return { ...currentConfig, ...parsed };
  } catch (err) {
    if (onFallback) onFallback();
    return localParsePrompt(promptText, currentConfig);
  }
}
