import { EXAMPLE_MESSAGES, TRAINING_MESSAGES } from "./examples.js";
import { findLookalikeDomains } from "./domain-check.js";
import { scoreMessage, trainClassifier } from "./model.js";

const MAX_MESSAGE_LENGTH = 5000;
const state = {
  corrections: [],
  classifier: trainClassifier(TRAINING_MESSAGES),
  hasFeedback: false
};

const el = {
  form: document.getElementById("analysis-form"),
  input: document.getElementById("message-input"),
  inputError: document.getElementById("input-error"),
  characterCount: document.getElementById("character-count"),
  resultPanel: document.getElementById("result-panel"),
  riskBadge: document.getElementById("risk-badge"),
  resultScore: document.getElementById("result-score"),
  resultSummary: document.getElementById("result-summary"),
  signalTrack: document.getElementById("signal-track"),
  signalFill: document.getElementById("signal-fill"),
  evidenceList: document.getElementById("evidence-list"),
  domainWarning: document.getElementById("domain-warning"),
  domainFindings: document.getElementById("domain-findings"),
  nextStep: document.getElementById("next-step-text"),
  feedbackBox: document.getElementById("feedback-box"),
  feedbackStatus: document.getElementById("feedback-status")
};

function getRiskLevel(score) {
  if (score >= 68) return "high";
  if (score >= 38) return "review";
  return "low";
}

function getRiskCopy(level, domainFindings) {
  if (domainFindings.length > 0) {
    const brandNames = [...new Set(domainFindings.map((finding) => finding.brand))];
    return {
      label: level === "high" ? "High + domain warning" : "Check this domain",
      summary: `A link looks similar to a listed brand domain (${brandNames.join(", ")}).`,
      nextStep: "Do not sign in or pay through that address. Open the brand's official app or type a trusted address yourself."
    };
  }

  if (level === "high") {
    return {
      label: "High signal",
      summary: "Several wording patterns are commonly used to pressure people into acting.",
      nextStep: "Do not use the links or contact details in this message. Open the official app or website yourself, or call a number you already trust."
    };
  }
  if (level === "review") {
    return {
      label: "Take a closer look",
      summary: "Some wording deserves a pause. Check the request before you respond.",
      nextStep: "Verify the request through a separate, trusted channel. Never share a password or sign-in code in reply to a message."
    };
  }
  return {
    label: "No strong signal",
    summary: "The model did not find many scam-like language patterns in this text.",
    nextStep: "This is not proof that the sender is genuine. If the request is unexpected, verify it through a contact method you already trust."
  };
}

function renderSignals(signals) {
  el.evidenceList.replaceChildren();
  if (signals.length === 0) {
    const empty = document.createElement("span");
    empty.className = "evidence-empty";
    empty.textContent = "No strong scam-language patterns from the starter examples stood out.";
    el.evidenceList.append(empty);
    return;
  }

  for (const signal of signals) {
    const item = document.createElement("span");
    item.className = "evidence-chip";
    item.textContent = signal.term;
    el.evidenceList.append(item);
  }
}

function renderDomainFindings(findings) {
  el.domainFindings.replaceChildren();
  el.domainWarning.hidden = findings.length === 0;

  for (const finding of findings) {
    const item = document.createElement("li");
    const host = document.createElement("code");
    const reference = document.createElement("span");
    host.textContent = finding.host;
    reference.textContent = `Close to ${finding.brand} (${finding.domain})`;
    item.append(host, reference);
    el.domainFindings.append(item);
  }
}

function analyzeMessage() {
  const message = el.input.value.trim();
  if (!message) {
    el.input.setAttribute("aria-invalid", "true");
    el.inputError.textContent = "Paste a message before running the check.";
    el.inputError.hidden = false;
    el.input.focus();
    return false;
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    el.input.setAttribute("aria-invalid", "true");
    el.inputError.textContent = `Messages must be ${MAX_MESSAGE_LENGTH.toLocaleString()} characters or fewer.`;
    el.inputError.hidden = false;
    el.input.focus();
    return false;
  }

  el.input.removeAttribute("aria-invalid");
  el.inputError.hidden = true;

  const result = scoreMessage(state.classifier, message);
  const languageLevel = getRiskLevel(result.score);
  const domainFindings = findLookalikeDomains(message);
  const level = domainFindings.length > 0 && languageLevel === "low" ? "review" : languageLevel;
  const copy = getRiskCopy(level, domainFindings);

  el.resultPanel.dataset.risk = level;
  el.riskBadge.textContent = copy.label;
  el.resultScore.replaceChildren();
  const scoreNumber = document.createTextNode(String(result.score));
  const scoreScale = document.createElement("span");
  scoreScale.textContent = "/100";
  el.resultScore.append(scoreNumber, scoreScale);
  el.resultSummary.textContent = copy.summary;
  el.nextStep.textContent = copy.nextStep;
  el.signalFill.style.width = `${result.score}%`;
  el.signalTrack.setAttribute("aria-valuenow", String(result.score));
  renderSignals(result.signals);
  renderDomainFindings(domainFindings);

  state.hasFeedback = false;
  el.feedbackStatus.textContent = "";
  el.feedbackBox.hidden = false;
  for (const button of el.feedbackBox.querySelectorAll("button")) {
    button.disabled = false;
    button.setAttribute("aria-pressed", "false");
  }
  return true;
}

function updateCharacterCount() {
  el.characterCount.textContent = `${el.input.value.length.toLocaleString()} / ${MAX_MESSAGE_LENGTH.toLocaleString()}`;
}

for (const button of document.querySelectorAll("[data-example]")) {
  button.addEventListener("click", () => {
    const example = EXAMPLE_MESSAGES[button.dataset.example];
    if (!example) {
      throw new Error(`Unknown example: ${button.dataset.example}`);
    }

    el.input.value = example.text;
    updateCharacterCount();
    for (const exampleButton of document.querySelectorAll("[data-example]")) {
      exampleButton.setAttribute("aria-pressed", String(exampleButton === button));
    }
    analyzeMessage();
  });
}

el.input.addEventListener("input", () => {
  updateCharacterCount();
  if (el.input.value.trim()) {
    el.input.removeAttribute("aria-invalid");
    el.inputError.hidden = true;
  }
  for (const button of document.querySelectorAll("[data-example]")) {
    button.setAttribute("aria-pressed", "false");
  }
});

el.form.addEventListener("submit", (event) => {
  event.preventDefault();
  analyzeMessage();
});

el.feedbackBox.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-feedback]");
  if (!button || state.hasFeedback) return;

  const label = button.dataset.feedback;
  if (label !== "scam" && label !== "legitimate") {
    throw new Error(`Unsupported feedback label: ${label}`);
  }

  state.corrections.push({ label, text: el.input.value.trim() });
  state.classifier = trainClassifier([...TRAINING_MESSAGES, ...state.corrections]);
  state.hasFeedback = true;
  button.setAttribute("aria-pressed", "true");
  for (const option of el.feedbackBox.querySelectorAll("button")) {
    option.disabled = true;
  }
  el.feedbackStatus.textContent = `Thanks. The model will use your correction for later checks in this tab (${state.corrections.length} local ${state.corrections.length === 1 ? "correction" : "corrections"}).`;
});

const initialExample = EXAMPLE_MESSAGES.delivery;
el.input.value = initialExample.text;
document.querySelector('[data-example="delivery"]').setAttribute("aria-pressed", "true");
updateCharacterCount();
analyzeMessage();
