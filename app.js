const state = {
  questions: [],
  session: [],
  currentIndex: 0,
  selectedAnswer: "",
  answerLocked: false,
  progress: {}
};

const STORAGE_KEY = "englishExamPracticeProgress";
const SESSION_SIZE = 20;
const MASTERY_TARGET = 3;
const TYPE_LABELS = {
  choice: "\u9009\u62e9\u9898",
  judgment: "\u5224\u65ad\u9898",
  cloze: "\u9009\u8bcd\u586b\u7a7a"
};

const TEXT = {
  allUnits: "\u5168\u90e8\u5355\u5143",
  allTypes: "\u5168\u90e8\u9898\u578b",
  submitHint: "\u63d0\u4ea4\u540e\u4f1a\u663e\u793a\u6b63\u8bef\uff1b\u540c\u4e00\u9898\u7d2f\u8ba1\u7b54\u5bf9 3 \u6b21\u540e\u6807\u8bb0\u4e3a\u638c\u63e1\u5e76\u81ea\u52a8\u8df3\u8fc7\u3002",
  empty: "\u5f53\u524d\u7b5b\u9009\u8303\u56f4\u5185\u6ca1\u6709\u672a\u638c\u63e1\u9898\u76ee",
  emptyHelp: "\u53ef\u4ee5\u5207\u6362\u5355\u5143\u6216\u9898\u578b\uff0c\u6216\u91cd\u7f6e\u8fdb\u5ea6\u540e\u91cd\u65b0\u7ec3\u4e60\u3002",
  inputPlaceholder: "\u8f93\u5165\u7b54\u6848",
  answerFirst: "\u8bf7\u5148\u4f5c\u7b54\u3002",
  submitted: "\u672c\u6b21\u5df2\u63d0\u4ea4\uff0c\u8bf7\u5207\u6362\u9898\u76ee\u540e\u518d\u7ee7\u7eed\u4f5c\u7b54\u3002",
  correct: "\u6b63\u786e",
  wrong: "\u9519\u8bef",
  mastered: "\u672c\u9898\u5df2\u638c\u63e1\uff0c\u5df2\u4ece\u672c\u7ec4\u79fb\u9664\u3002",
  resetConfirm: "\u786e\u5b9a\u6e05\u7a7a\u6240\u6709\u7ec3\u4e60\u8fdb\u5ea6\uff1f",
  loadFail: "\u9898\u5e93\u52a0\u8f7d\u5931\u8d25"
};

const els = {
  totalCount: document.querySelector("#totalCount"),
  masteredCount: document.querySelector("#masteredCount"),
  visibleCount: document.querySelector("#visibleCount"),
  unitFilter: document.querySelector("#unitFilter"),
  typeFilter: document.querySelector("#typeFilter"),
  progressText: document.querySelector("#progressText"),
  progressFill: document.querySelector("#progressFill"),
  unitBreakdown: document.querySelector("#unitBreakdown"),
  questionMeta: document.querySelector("#questionMeta"),
  questionText: document.querySelector("#questionText"),
  masteryBadge: document.querySelector("#masteryBadge"),
  answerArea: document.querySelector("#answerArea"),
  feedback: document.querySelector("#feedback"),
  prevBtn: document.querySelector("#prevBtn"),
  submitBtn: document.querySelector("#submitBtn"),
  nextBtn: document.querySelector("#nextBtn"),
  shuffleBtn: document.querySelector("#shuffleBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  questionList: document.querySelector("#questionList"),
  queueHint: document.querySelector("#queueHint")
};

function loadProgress() {
  try {
    state.progress = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    state.progress = {};
  }
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
}

function getRecord(id) {
  if (!state.progress[id]) {
    state.progress[id] = { correct: 0, attempts: 0, wrong: 0 };
  }
  return state.progress[id];
}

function isMastered(question) {
  return (getRecord(question.id).correct || 0) >= MASTERY_TARGET;
}

function normalizeAnswer(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function optionKey(index) {
  return String.fromCharCode(65 + index);
}

function shuffleArray(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function prepareQuestion(question) {
  if (question.type === "cloze") {
    return { ...question, displayOptions: [], displayAnswer: question.answer };
  }

  const options = question.options.map((text, index) => ({
    text,
    originalKey: optionKey(index)
  }));
  const displayOptions = shuffleArray(options);
  const correctIndex = displayOptions.findIndex(option => option.originalKey === question.answer);

  return {
    ...question,
    displayOptions,
    displayAnswer: optionKey(correctIndex),
    displayAnswerText: displayOptions[correctIndex]?.text || ""
  };
}

function eligibleQuestions() {
  const unit = els.unitFilter.value;
  const type = els.typeFilter.value;
  return state.questions.filter(question => {
    const unitOk = unit === "all" || String(question.unit) === unit;
    const typeOk = type === "all" || question.type === type;
    return unitOk && typeOk && !isMastered(question);
  });
}

function buildSession() {
  const candidates = eligibleQuestions();
  state.session = shuffleArray(candidates)
    .slice(0, SESSION_SIZE)
    .map(prepareQuestion);
  state.currentIndex = 0;
  state.selectedAnswer = "";
  state.answerLocked = false;
  updateAll();
}

function populateFilters() {
  const units = [...new Set(state.questions.map(q => q.unit))].sort((a, b) => a - b);
  els.unitFilter.innerHTML = `<option value="all">${TEXT.allUnits}</option>` +
    units.map(unit => `<option value="${unit}">Unit ${unit}</option>`).join("");

  els.typeFilter.innerHTML = `<option value="all">${TEXT.allTypes}</option>` +
    Object.entries(TYPE_LABELS).map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
}

function currentQuestion() {
  return state.session[state.currentIndex];
}

function renderQuestion() {
  const question = currentQuestion();
  els.feedback.className = "feedback";
  els.feedback.textContent = TEXT.submitHint;
  els.answerArea.innerHTML = "";

  if (!question) {
    els.questionMeta.textContent = "";
    els.questionText.textContent = TEXT.empty;
    els.masteryBadge.textContent = `0/${MASTERY_TARGET}`;
    els.answerArea.innerHTML = `<div class="empty-state">${TEXT.emptyHelp}</div>`;
    return;
  }

  const record = getRecord(question.id);
  els.questionMeta.textContent = `Unit ${question.unit} · ${question.part} · ${TYPE_LABELS[question.type]} · ${state.currentIndex + 1}/${state.session.length}`;
  els.questionText.textContent = question.question;
  els.masteryBadge.textContent = `${Math.min(record.correct || 0, MASTERY_TARGET)}/${MASTERY_TARGET}`;

  if (question.type === "cloze") {
    const input = document.createElement("input");
    input.className = "fill-input";
    input.placeholder = TEXT.inputPlaceholder;
    input.autocomplete = "off";
    input.addEventListener("input", event => {
      state.selectedAnswer = event.target.value;
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") submitAnswer();
    });
    els.answerArea.append(input);
    input.focus();
    return;
  }

  question.displayOptions.forEach((option, index) => {
    const key = optionKey(index);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";
    button.innerHTML = `<span class="option-key">${key}</span><span>${option.text}</span>`;
    button.addEventListener("click", () => {
      state.selectedAnswer = key;
      document.querySelectorAll(".option").forEach(item => item.classList.remove("selected"));
      button.classList.add("selected");
    });
    els.answerArea.append(button);
  });
}

function renderStats() {
  const mastered = state.questions.filter(isMastered).length;
  const percent = state.questions.length ? Math.round((mastered / state.questions.length) * 100) : 0;
  els.totalCount.textContent = state.questions.length;
  els.masteredCount.textContent = mastered;
  els.visibleCount.textContent = state.session.length;
  els.progressText.textContent = `${percent}%`;
  els.progressFill.style.width = `${percent}%`;

  const rows = [];
  for (let unit = 1; unit <= 9; unit += 1) {
    const unitQuestions = state.questions.filter(q => q.unit === unit);
    const unitMastered = unitQuestions.filter(isMastered).length;
    rows.push(`<div class="breakdown-row"><span>Unit ${unit}</span><strong>${unitMastered}/${unitQuestions.length}</strong></div>`);
  }
  els.unitBreakdown.innerHTML = rows.join("");
}

function renderList() {
  els.queueHint.textContent = `${state.session.length} \u9898`;
  if (!state.session.length) {
    els.questionList.innerHTML = "";
    return;
  }

  els.questionList.innerHTML = "";
  state.session.forEach((question, index) => {
    const record = getRecord(question.id);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `question-chip${index === state.currentIndex ? " active" : ""}`;
    chip.innerHTML = `<small>U${question.unit} ${TYPE_LABELS[question.type]} #${index + 1}</small><span>${Math.min(record.correct || 0, MASTERY_TARGET)}/${MASTERY_TARGET}</span>`;
    chip.addEventListener("click", () => {
      state.currentIndex = index;
      state.selectedAnswer = "";
      state.answerLocked = false;
      updateAll();
    });
    els.questionList.append(chip);
  });
}

function updateAll() {
  renderStats();
  renderQuestion();
  renderList();
}

function answerLabel(question) {
  if (question.type === "cloze") return question.answer;
  return `${question.displayAnswer}. ${question.displayAnswerText}`;
}

function removeCurrentMasteredQuestion() {
  state.session.splice(state.currentIndex, 1);
  state.currentIndex = Math.min(state.currentIndex, Math.max(state.session.length - 1, 0));
  state.selectedAnswer = "";
  state.answerLocked = false;
}

function submitAnswer() {
  const question = currentQuestion();
  if (!question) return;

  if (state.answerLocked) {
    els.feedback.className = "feedback";
    els.feedback.textContent = TEXT.submitted;
    return;
  }

  if (!normalizeAnswer(state.selectedAnswer)) {
    els.feedback.className = "feedback wrong";
    els.feedback.textContent = TEXT.answerFirst;
    return;
  }

  const correct = question.type === "cloze"
    ? normalizeAnswer(state.selectedAnswer) === normalizeAnswer(question.answer)
    : state.selectedAnswer === question.displayAnswer;
  const record = getRecord(question.id);
  state.answerLocked = true;
  record.attempts = (record.attempts || 0) + 1;

  if (correct) {
    record.correct = Math.min((record.correct || 0) + 1, MASTERY_TARGET);
    saveProgress();

    if (record.correct >= MASTERY_TARGET) {
      removeCurrentMasteredQuestion();
      updateAll();
      els.feedback.className = "feedback correct";
      els.feedback.textContent = `${TEXT.correct}\u3002${TEXT.mastered}`;
      return;
    }

    els.feedback.className = "feedback correct";
    els.feedback.textContent = `${TEXT.correct}\u3002\u7b54\u6848\uff1a${answerLabel(question)}\u3002\u8fd8\u9700\u7b54\u5bf9 ${MASTERY_TARGET - record.correct} \u6b21\u3002`;
  } else {
    record.wrong = (record.wrong || 0) + 1;
    saveProgress();
    els.feedback.className = "feedback wrong";
    els.feedback.textContent = `${TEXT.wrong}\u3002\u6b63\u786e\u7b54\u6848\uff1a${answerLabel(question)}\u3002`;
  }

  renderStats();
  renderList();
  els.masteryBadge.textContent = `${Math.min(record.correct || 0, MASTERY_TARGET)}/${MASTERY_TARGET}`;
}

function go(delta) {
  if (!state.session.length) return;
  state.currentIndex = (state.currentIndex + delta + state.session.length) % state.session.length;
  state.selectedAnswer = "";
  state.answerLocked = false;
  updateAll();
}

function resetProgress() {
  if (!confirm(TEXT.resetConfirm)) return;
  state.progress = {};
  saveProgress();
  buildSession();
}

async function init() {
  const response = await fetch("./data/questions.json");
  const data = await response.json();
  state.questions = data.questions;
  loadProgress();
  populateFilters();
  buildSession();
}

els.unitFilter.addEventListener("change", buildSession);
els.typeFilter.addEventListener("change", buildSession);
els.prevBtn.addEventListener("click", () => go(-1));
els.nextBtn.addEventListener("click", () => go(1));
els.shuffleBtn.addEventListener("click", buildSession);
els.submitBtn.addEventListener("click", submitAnswer);
els.resetBtn.addEventListener("click", resetProgress);

init().catch(error => {
  els.questionText.textContent = TEXT.loadFail;
  els.answerArea.innerHTML = `<div class="empty-state">${error.message}</div>`;
});