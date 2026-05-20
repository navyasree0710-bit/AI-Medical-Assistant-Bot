(() => {
if (window.__medinovaAppInitialized) {
  console.warn("MediNova app is already initialized. Skipping duplicate event binding.");
  return;
}

window.__medinovaAppInitialized = true;
window.__medinovaRuntime = window.__medinovaRuntime || {
  animationFrameId: null,
  animationLoopRunning: false,
  loadedModels: new Map(),
  organClickLocked: false
};

const emergencyTerms = [
  "chest pain",
  "breathing difficulty",
  "difficulty breathing",
  "shortness of breath",
  "severe bleeding",
  "unconsciousness",
  "unconscious",
  "stroke symptoms",
  "face drooping",
  "arm weakness",
  "speech difficulty"
];

const commonGuidance = [
  {
    terms: ["fever", "temperature", "chills"],
    title: "Fever or chills",
    advice: "Rest, drink fluids, monitor temperature, and consider medical advice if fever is high, persistent, or occurs with rash, confusion, stiff neck, breathing difficulty, or dehydration."
  },
  {
    terms: ["cough", "sore throat", "cold", "runny nose"],
    title: "Cold, cough, or throat symptoms",
    advice: "Hydration, warm fluids, rest, and avoiding smoke may help. Seek care if symptoms worsen, breathing becomes hard, chest pain appears, or fever persists."
  },
  {
    terms: ["headache", "migraine"],
    title: "Headache",
    advice: "Track triggers, hydration, sleep, and pain severity. Sudden worst headache, weakness, confusion, fainting, or head injury needs urgent evaluation."
  },
  {
    terms: ["stomach", "nausea", "vomit", "diarrhea", "abdominal"],
    title: "Digestive symptoms",
    advice: "Small sips of fluids and bland food can help mild symptoms. Severe pain, blood in stool or vomit, pregnancy concerns, or dehydration needs prompt care."
  },
  {
    terms: ["rash", "skin", "itching", "swelling"],
    title: "Skin concern",
    advice: "Avoid scratching and note new products, foods, or medicines. Rapid swelling, trouble breathing, fever, spreading redness, or severe pain needs urgent care."
  }
];

const navButtons = document.querySelectorAll(".nav-link");
const sectionLinks = document.querySelectorAll("[data-section-link]");
const chatPromptButtons = document.querySelectorAll("[data-chat-prompt]");
const sections = document.querySelectorAll(".page-section");
const mainContent = document.querySelector(".main-content");
const appLoader = document.getElementById("appLoader");
const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const chatWindow = document.getElementById("chatWindow");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const symptomForm = document.getElementById("symptomForm");
const symptomInput = document.getElementById("symptomInput");
const symptomResult = document.getElementById("symptomResult");
const emergencyInput = document.getElementById("emergencyInput");
const emergencyCheckBtn = document.getElementById("emergencyCheckBtn");
const emergencyResult = document.getElementById("emergencyResult");
const reportUpload = document.getElementById("reportUpload");
const imageUpload = document.getElementById("imageUpload");
const reportPreview = document.getElementById("reportPreview");
const imagePreview = document.getElementById("imagePreview");
const reportSummary = document.getElementById("reportSummary");
const imageSummary = document.getElementById("imageSummary");
const summarizeReportBtn = document.getElementById("summarizeReportBtn");
const analyzeImageBtn = document.getElementById("analyzeImageBtn");
const demoGuideBtn = document.getElementById("demoGuideBtn");
const demoModal = document.getElementById("demoModal");
const closeDemoModal = document.getElementById("closeDemoModal");

let uploadedReport = null;
let uploadedImage = null;
const runtime = window.__medinovaRuntime;

runtime.actionLocks = runtime.actionLocks || new Set();

function beginAction(actionKey) {
  if (runtime.actionLocks.has(actionKey)) {
    return false;
  }

  runtime.actionLocks.add(actionKey);
  return true;
}

function endAction(actionKey) {
  runtime.actionLocks.delete(actionKey);
}

function endActionSoon(actionKey, delay = 250) {
  window.setTimeout(() => endAction(actionKey), delay);
}

function showSection(sectionId) {
  mainContent.classList.add("switching");

  sections.forEach((section) => {
    section.classList.toggle("active", section.id === sectionId);
  });

  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.section === sectionId);
  });

  sidebar.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });

  window.setTimeout(() => {
    mainContent.classList.remove("switching");
  }, 420);
}

function containsEmergency(text) {
  const lower = text.toLowerCase();
  return emergencyTerms.filter((term) => lower.includes(term));
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return map[character];
  });
}

function addBubble(text, sender = "bot") {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${sender}`;
  bubble.textContent = text;
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function addTypingBubble() {
  const typing = document.createElement("div");
  typing.className = "chat-bubble bot";
  typing.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
  chatWindow.appendChild(typing);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return typing;
}

function generateChatResponse(message) {
  const redFlags = containsEmergency(message);

  if (redFlags.length) {
    return "Seek immediate medical attention. Your message includes possible red-flag symptoms: " + redFlags.join(", ") + ". Call local emergency services or go to the nearest emergency department now.";
  }

  const lower = message.toLowerCase();

  if (lower.includes("report") || lower.includes("blood test") || lower.includes("lab")) {
    return "I can help explain report terms in simple language, but I cannot diagnose. Upload the report in the analyzer section, then review the summary with a qualified clinician, especially for abnormal values.";
  }

  if (lower.includes("medicine") || lower.includes("dose") || lower.includes("prescription")) {
    return "Medication decisions depend on age, allergies, pregnancy status, medical history, and other medicines. Please follow your prescription label and ask a doctor or pharmacist before changing any dose.";
  }

  if (lower.includes("fever")) {
    return "For a mild fever, rest, fluids, and monitoring can help. Seek medical care if fever is high, lasts more than a few days, occurs in an infant, or comes with confusion, rash, stiff neck, dehydration, or breathing difficulty.";
  }

  if (lower.includes("diet") || lower.includes("exercise") || lower.includes("wellness")) {
    return "General wellness usually starts with balanced meals, regular movement, sleep, hydration, and preventive checkups. A clinician can personalize guidance for your health conditions and goals.";
  }

  return "I can share general educational information and help you prepare questions for a clinician. Please include symptom duration, severity, age group, and any known conditions. I cannot provide a diagnosis or emergency care.";
}

function buildSymptomSuggestions(text) {
  const redFlags = containsEmergency(text);

  if (redFlags.length) {
    return {
      urgent: true,
      html: `
        <span class="status-dot"></span>
        <h3>Seek immediate medical attention.</h3>
        <p>Your symptoms mention: ${escapeHtml(redFlags.join(", "))}. These can be emergency warning signs. Call local emergency services or go to the nearest emergency department now.</p>
        <p>This tool is educational and cannot evaluate your condition remotely.</p>
      `
    };
  }

  const lower = text.toLowerCase();
  const matches = commonGuidance.filter((item) => item.terms.some((term) => lower.includes(term)));

  if (!matches.length) {
    return {
      urgent: false,
      html: `
        <span class="status-dot"></span>
        <h3>General educational guidance</h3>
        <p>I did not find a specific pattern in the built-in guidance rules. Track your symptoms, duration, severity, triggers, and medicines. If symptoms are severe, worsening, unusual, or concerning, contact a healthcare professional.</p>
        <p><strong>Not a diagnosis:</strong> This checker is educational and cannot replace a clinician.</p>
      `
    };
  }

  const listItems = matches.map((match) => `<li><strong>${match.title}:</strong> ${match.advice}</li>`).join("");
  return {
    urgent: false,
    html: `
      <span class="status-dot"></span>
      <h3>Possible educational suggestions</h3>
      <ul>${listItems}</ul>
      <p><strong>Not a real medical diagnosis.</strong> Use this to prepare for a discussion with a qualified clinician.</p>
    `
  };
}

function previewFile(file, previewTarget) {
  const fileUrl = URL.createObjectURL(file);
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";

  if (isImage) {
    previewTarget.innerHTML = `<img src="${fileUrl}" alt="Uploaded file preview">`;
    return;
  }

  if (isPdf) {
    previewTarget.innerHTML = `<embed src="${fileUrl}" type="application/pdf" aria-label="Uploaded PDF preview">`;
    return;
  }

  previewTarget.textContent = `${file.name} selected. Preview is unavailable for this file type.`;
}

function wireDropZone(input, onFile) {
  const zone = input.closest(".drop-zone");

  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("drag-over");
  });

  zone.addEventListener("dragleave", () => {
    zone.classList.remove("drag-over");
  });

  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("drag-over");
    const [file] = event.dataTransfer.files;
    if (file) {
      input.files = event.dataTransfer.files;
      onFile(file);
    }
  });

  input.addEventListener("change", () => {
    const [file] = input.files;
    if (file) {
      onFile(file);
    }
  });
}

navButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();

    if (!beginAction(`nav:${button.dataset.section}`)) {
      return;
    }

    showSection(button.dataset.section);
    endActionSoon(`nav:${button.dataset.section}`, 420);
  });
});

sectionLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();

    if (!beginAction(`section-link:${link.dataset.sectionLink}`)) {
      return;
    }

    showSection(link.dataset.sectionLink);
    endActionSoon(`section-link:${link.dataset.sectionLink}`, 420);
  });
});

chatPromptButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();

    if (!beginAction(`chat-prompt:${button.dataset.chatPrompt}`)) {
      return;
    }

    chatInput.value = button.dataset.chatPrompt;
    chatInput.focus();
    endActionSoon(`chat-prompt:${button.dataset.chatPrompt}`);
  });
});

menuToggle.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("menu-toggle")) {
    return;
  }

  sidebar.classList.toggle("open");
  endActionSoon("menu-toggle");
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!beginAction("chat-submit")) {
    return;
  }

  const message = chatInput.value.trim();

  if (!message) {
    endAction("chat-submit");
    return;
  }

  addBubble(message, "user");
  chatInput.value = "";
  const typingBubble = addTypingBubble();

  window.setTimeout(() => {
    typingBubble.remove();
    addBubble(generateChatResponse(message));
    endAction("chat-submit");
  }, 850);
});

symptomForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!beginAction("symptom-submit")) {
    return;
  }

  const text = symptomInput.value.trim();

  if (!text) {
    symptomResult.classList.remove("urgent");
    symptomResult.innerHTML = `
      <span class="status-dot"></span>
      <h3>Please enter symptoms</h3>
      <p>Add symptoms, duration, and severity to receive educational suggestions.</p>
    `;
    endActionSoon("symptom-submit");
    return;
  }

  const result = buildSymptomSuggestions(text);
  symptomResult.classList.toggle("urgent", result.urgent);
  symptomResult.innerHTML = result.html;
  endActionSoon("symptom-submit");
});

emergencyCheckBtn.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("emergency-check")) {
    return;
  }

  const text = emergencyInput.value.trim();
  const redFlags = containsEmergency(text);

  if (!text) {
    emergencyResult.className = "emergency-result";
    emergencyResult.innerHTML = "<strong>Please enter symptoms to check.</strong><p>The emergency checker will look for urgent red-flag wording.</p>";
    endActionSoon("emergency-check");
    return;
  }

  if (redFlags.length) {
    emergencyResult.className = "emergency-result urgent";
    emergencyResult.innerHTML = `
      <strong>Seek immediate medical attention.</strong>
      <p>Detected red flags: ${escapeHtml(redFlags.join(", "))}. Call emergency services or go to the nearest emergency department now.</p>
    `;
    endActionSoon("emergency-check");
    return;
  }

  emergencyResult.className = "emergency-result";
  emergencyResult.innerHTML = "<strong>No listed emergency phrase detected.</strong><p>If symptoms feel severe, sudden, unusual, or rapidly worsening, seek urgent medical help anyway.</p>";
  endActionSoon("emergency-check");
});

wireDropZone(reportUpload, (file) => {
  uploadedReport = file;
  previewFile(file, reportPreview);
  reportSummary.innerHTML = `
    <strong>${escapeHtml(file.name)}</strong>
    <p>Report selected. Click summarize to generate a safe plain-language educational summary.</p>
  `;
});

wireDropZone(imageUpload, (file) => {
  uploadedImage = file;
  previewFile(file, imagePreview);
  imageSummary.innerHTML = `
    <strong>${escapeHtml(file.name)}</strong>
    <p>Image selected. Click analyze to view placeholder educational guidance.</p>
  `;
});

summarizeReportBtn.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("report-summary")) {
    return;
  }

  if (!uploadedReport) {
    reportSummary.innerHTML = "<strong>No report selected</strong><p>Please upload a PDF or image report first.</p>";
    endActionSoon("report-summary");
    return;
  }

  reportSummary.classList.add("loading");
  reportSummary.innerHTML = "<strong>Analyzing report...</strong><p>Preparing a safe plain-language educational summary.</p>";

  window.setTimeout(() => {
    reportSummary.classList.remove("loading");
    reportSummary.innerHTML = `
      <strong>Plain-language report summary</strong>
      <p>This application identified a report file named ${escapeHtml(uploadedReport.name)}. A real AI analyzer would extract values, compare them with reference ranges, explain abnormal items cautiously, and recommend discussing results with a clinician.</p>
      <p><strong>Privacy notice:</strong> In this frontend application, the file is previewed locally in your browser and is not uploaded to a server.</p>
    `;
    endAction("report-summary");
  }, 900);
});

analyzeImageBtn.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("image-analysis")) {
    return;
  }

  if (!uploadedImage) {
    imageSummary.innerHTML = "<strong>No image selected</strong><p>Please upload a skin or medical image first.</p>";
    endActionSoon("image-analysis");
    return;
  }

  imageSummary.classList.add("loading");
  imageSummary.innerHTML = "<strong>Reviewing image...</strong><p>Generating safe placeholder educational guidance.</p>";

  window.setTimeout(() => {
    imageSummary.classList.remove("loading");
    imageSummary.innerHTML = `
      <strong>Placeholder image analysis</strong>
      <p>The uploaded image is ready for review in a real model workflow. This application does not diagnose skin conditions. Monitor changes in size, color, pain, bleeding, or spreading redness and contact a healthcare professional for evaluation.</p>
    `;
    endAction("image-analysis");
  }, 900);
});

demoGuideBtn.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("demo-guide-open")) {
    return;
  }

  demoModal.classList.add("show");
  demoModal.setAttribute("aria-hidden", "false");
  endActionSoon("demo-guide-open");
});

closeDemoModal.addEventListener("click", (event) => {
  event.preventDefault();

  if (!beginAction("demo-guide-close")) {
    return;
  }

  demoModal.classList.remove("show");
  demoModal.setAttribute("aria-hidden", "true");
  endActionSoon("demo-guide-close");
});

demoModal.addEventListener("click", (event) => {
  if (event.target !== demoModal) {
    return;
  }

  event.preventDefault();

  if (!beginAction("demo-guide-close")) {
    return;
  }

  demoModal.classList.remove("show");
  demoModal.setAttribute("aria-hidden", "true");
  endActionSoon("demo-guide-close");
});

window.addEventListener("load", () => {
  window.setTimeout(() => {
    appLoader.classList.add("hidden");
  }, 520);
});
})();
