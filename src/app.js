import { Generator } from "./generator.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const num = (k) => (params.has(k) ? Number(params.get(k)) : undefined);

const generateButton = $("generate");
const randomButton = $("random");
const targetSelect = $("target");
const formSelect = $("form");
const originSelect = $("u-origin");
const post = $("post");
const status = $("status");
const uMeta = $("u-meta");
const uPost = $("u-post");
const uStatus = $("u-status");
let gen;

const ORIGIN_LABELS = {
  any: "all hand-written posts",
  source: "the 82 posts the model was trained on",
  new: "40 later posts the model has never seen",
};

function controlTagsFor(entry) {
  const text = (entry.text || "").trim();
  const length = text.length < 180 ? "SHORT" : text.length < 320 ? "MEDIUM" : "LONG";
  return `<${length}><CONTEMPT_${entry.intensity}><FORM_${entry.form.toUpperCase()}><TARGET_${entry.target.toUpperCase()}>`;
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}

for (const tab of document.querySelectorAll('[role="tab"]'))
  tab.addEventListener("click", () => {
    for (const t of document.querySelectorAll('[role="tab"]')) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      $(t.getAttribute("aria-controls")).hidden = !on;
    }
    generateButton.hidden = tab.id !== "tab-generate";
    randomButton.hidden = tab.id !== "tab-universe";
  });

targetSelect?.addEventListener("change", () => {
  if (targetSelect.value === "contrast" && formSelect) formSelect.value = "contrast";
});

async function generate() {
  if (!gen || generateButton.disabled) return;
  generateButton.disabled = true;
  setStatus("Generating...");
  try {
    const result = await gen.generate(
      {
        target: targetSelect ? targetSelect.value : "pear",
        form: formSelect ? formSelect.value : gen.meta.generation.form,
        length: "medium",
        intensity: 3,
      },
      "",
      undefined,
      num("seed") ?? null,
    );
    if (result.ok) {
      post.textContent = result.text;
      setStatus(result.message);
    } else {
      post.textContent = "";
      setStatus(result.message || "No post generated. Try again.", true);
    }
    window.lastResult = result;
  } catch (err) {
    console.error(err);
    post.textContent = "";
    setStatus("Could not generate a post. Try again.", true);
  } finally {
    generateButton.disabled = false;
  }
}

generateButton.addEventListener("click", generate);

let current = null;
function universePool() {
  const origin = originSelect ? originSelect.value : "any";
  return origin === "any" ? gen.meta.universe : gen.meta.universe.filter((e) => e.origin === origin);
}

function reportUniversePool() {
  if (!gen || !uStatus) return;
  const pool = universePool();
  const origin = originSelect ? originSelect.value : "any";
  uStatus.textContent = `${pool.length} of ${gen.meta.universe.length}: ${ORIGIN_LABELS[origin]}.`;
}

originSelect?.addEventListener("change", reportUniversePool);

randomButton.addEventListener("click", () => {
  const pool = universePool();
  if (!pool.length) return;
  const posts = current && pool.length > 1 ? pool.filter((entry) => entry.id !== current.id) : pool;
  current = posts[Math.floor(Math.random() * posts.length)];
  if (uMeta) {
    const situation = current.situation ? `  ·  ${current.situation}` : "";
    uMeta.textContent = `${current.id}  ·  ${controlTagsFor(current)}${situation}`;
  }
  uPost.textContent = current.text.trim();
  reportUniversePool();
});

try {
  gen = await Generator.load(
    { workers: num("workers"), slots: num("slots"), weights: params.get("weights"), kernel: params.get("kernel"), gemm: num("gemm") },
  );
  if (formSelect) {
    for (const form of gen.meta.forms) {
      const opt = document.createElement("option");
      opt.value = form;
      opt.textContent = form;
      if (form === gen.meta.generation.form) opt.selected = true;
      formSelect.appendChild(opt);
    }
  }
  generateButton.disabled = false;
  randomButton.disabled = gen.meta.universe.length === 0;
  setStatus("");
  reportUniversePool();
  const foot = $("foot");
  if (foot) foot.textContent = `${gen.meta.parameters.toLocaleString("en-US")} parameters`;
  window.pp = gen;
} catch (err) {
  console.error(err);
  setStatus(`Could not start: ${err.message}`, true);
}
