const expressionElement = document.getElementById("expression");
const resultElement = document.getElementById("result");
const calculator = document.querySelector(".calculator");
const historyPanel = document.getElementById("historyPanel");
const historyList = document.getElementById("historyList");
const historyButton = document.getElementById("historyButton");
const clearHistoryButton = document.getElementById("clearHistory");
const scientificToggle = document.getElementById("scientificToggle");
const scientificKeys = document.getElementById("scientificKeys");
const modeLabel = document.getElementById("modeLabel");
const memoryIndicator = document.getElementById("memoryIndicator");
const themeButton = document.getElementById("themeButton");
const historyFooter = document.getElementById("historyFooterText");
const modeButtons = document.querySelectorAll(".mode-button");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");

const HISTORY_KEY = "calci-history";
const MEMORY_KEY = "calci-memory";
const THEME_KEY = "calci-theme";
let expression = "";
let justEvaluated = false;
const storedHistory = readStoredValue(HISTORY_KEY, []);
const storedMemory = readStoredValue(MEMORY_KEY, 0);
let history = Array.isArray(storedHistory)
  ? storedHistory.filter((item) => item && typeof item.source === "string" && typeof item.result === "string").slice(0, 30)
  : [];
let memory = typeof storedMemory === "number" && Number.isFinite(storedMemory) ? storedMemory : 0;

function readStoredValue(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch {
    showStorageWarning();
    return fallback;
  }
}

function saveStoredValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    showStorageWarning();
    return false;
  }
}

function showStorageWarning() {
  historyFooter.textContent = "History and memory are available for this session only";
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Error";
  if (Object.is(value, -0)) return "0";
  if (Math.abs(value) >= 1e12 || (Math.abs(value) > 0 && Math.abs(value) < 1e-8)) {
    return value.toExponential(8).replace(/\.?0+e/, "e");
  }
  return Number(value.toPrecision(12)).toString();
}

function displaySource(source) {
  return source
    .replace(/\*/g, "×")
    .replace(/\//g, "÷")
    .replace(/-/g, "−")
    .replace(/\bpi\b/g, "π")
    .replace(/\bsqrt\b/g, "√");
}

function displayExpression() {
  expressionElement.textContent = displaySource(expression);
}

function tokenize(input) {
  const tokens = [];
  let position = 0;
  while (position < input.length) {
    if (/\s/.test(input[position])) {
      position += 1;
      continue;
    }
    const remaining = input.slice(position);
    const number = remaining.match(/^(?:\d+\.?\d*|\.\d+)/);
    const identifier = remaining.match(/^[a-zA-Z]+/);
    if (number) {
      tokens.push({ type: "number", value: Number(number[0]) });
      position += number[0].length;
    } else if (identifier) {
      tokens.push({ type: "identifier", value: identifier[0].toLowerCase() });
      position += identifier[0].length;
    } else if ("+-*/^()".includes(input[position])) {
      tokens.push({ type: input[position], value: input[position] });
      position += 1;
    } else {
      throw new Error("Invalid expression");
    }
  }
  return tokens;
}

function evaluate(input) {
  const tokens = tokenize(input);
  let position = 0;
  const current = () => tokens[position];

  function parsePrimary() {
    const token = current();
    if (!token) throw new Error("Incomplete expression");
    if (token.type === "number") {
      position += 1;
      return token.value;
    }
    if (token.type === "(") {
      position += 1;
      const value = parseExpression();
      if (!current() || current().type !== ")") throw new Error("Unclosed parenthesis");
      position += 1;
      return value;
    }
    if (token.type === "identifier") {
      position += 1;
      if (token.value === "pi") return Math.PI;
      if (token.value === "e") return Math.E;
      const functions = {
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        log: Math.log10,
        ln: Math.log,
        sqrt: Math.sqrt
      };
      const fn = functions[token.value];
      if (!fn || !current() || current().type !== "(") throw new Error("Unknown function");
      position += 1;
      const argument = parseExpression();
      if (!current() || current().type !== ")") throw new Error("Unclosed function");
      position += 1;
      return fn(argument);
    }
    throw new Error("Invalid expression");
  }

  function parsePower() {
    const base = parsePrimary();
    if (current() && current().type === "^") {
      position += 1;
      return Math.pow(base, parseUnary());
    }
    return base;
  }

  function parseUnary() {
    if (current() && (current().type === "+" || current().type === "-")) {
      const operator = current().type;
      position += 1;
      const value = parseUnary();
      return operator === "-" ? -value : value;
    }
    return parsePower();
  }

  function parseTerm() {
    let value = parseUnary();
    while (current() && (current().type === "*" || current().type === "/")) {
      const operator = current().type;
      position += 1;
      const right = parseUnary();
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }

  function parseExpression() {
    let value = parseTerm();
    while (current() && (current().type === "+" || current().type === "-")) {
      const operator = current().type;
      position += 1;
      const right = parseTerm();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = parseExpression();
  if (position !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid result");
  return result;
}

function updatePreview() {
  if (!expression) {
    resultElement.textContent = "0";
    return;
  }
  if (/[+\-*/^.(]$/.test(expression)) return;
  try {
    resultElement.textContent = formatNumber(evaluate(expression));
  } catch {
    resultElement.textContent = "—";
  }
}

function appendValue(value) {
  const isFunction = /^(sin|cos|tan|log|ln|sqrt)\($/.test(value);
  const isConstant = value === "pi";
  const endsWithValue = /[\d.)]$/.test(expression) || /\bpi$/.test(expression);

  if (justEvaluated) {
    if (/^[+\-*/^]$/.test(value)) {
      justEvaluated = false;
    } else {
      expression = "";
      justEvaluated = false;
    }
  }

  if (/^[+\-*/^]$/.test(value)) {
    if (!expression) {
      if (value === "-") expression = "-";
    } else if (/[+\-*/^]$/.test(expression)) {
      expression = expression.slice(0, -1) + value;
    } else {
      expression += value;
    }
  } else if (value === ".") {
    const currentNumber = expression.match(/(?:\d+\.?\d*|\.\d+)$/);
    if (currentNumber && currentNumber[0].includes(".")) return;
    expression += currentNumber ? "." : `${endsWithValue ? "*" : ""}0.`;
  } else if (value === ")") {
    const opens = (expression.match(/\(/g) || []).length;
    const closes = (expression.match(/\)/g) || []).length;
    if (opens > closes && !/[+\-*/^(]$/.test(expression)) expression += ")";
  } else if (isFunction || isConstant || value === "(") {
    expression += endsWithValue ? `*${value}` : value;
  } else if (/^\d$/.test(value)) {
    expression += endsWithValue && (/[.)]$/.test(expression) || /\bpi$/.test(expression)) ? `*${value}` : value;
  }

  displayExpression();
  updatePreview();
}

function showError(message) {
  resultElement.textContent = message;
}

function clear() {
  expression = "";
  justEvaluated = false;
  displayExpression();
  resultElement.textContent = "0";
}

function getCurrentValue() {
  if (expression && !/[+\-*/^.(]$/.test(expression)) return evaluate(expression);
  if (resultElement.textContent !== "Error" && resultElement.textContent !== "—") {
    const value = Number(resultElement.textContent);
    if (Number.isFinite(value)) return value;
  }
  throw new Error("Enter a valid number first");
}

function replaceWithValue(value) {
  expression = formatNumber(value);
  justEvaluated = false;
  displayExpression();
  resultElement.textContent = expression;
}

function toggleSign() {
  try {
    replaceWithValue(-getCurrentValue());
  } catch (error) {
    showError(error.message);
  }
}

function applyPercent() {
  try {
    replaceWithValue(getCurrentValue() / 100);
  } catch (error) {
    showError(error.message);
  }
}

function calculate() {
  if (!expression || /[+\-*/^.(]$/.test(expression)) return;
  try {
    const source = expression;
    const result = formatNumber(evaluate(source));
    expressionElement.textContent = `${displaySource(source)} =`;
    resultElement.textContent = result;
    addHistory(source, result);
    expression = result;
    justEvaluated = true;
  } catch {
    showError("Error");
  }
}

function addHistory(source, result) {
  history.unshift({ source, result, timestamp: Date.now() });
  history = history.slice(0, 30);
  saveStoredValue(HISTORY_KEY, history);
  renderHistory();
}

function renderHistory() {
  historyList.replaceChildren();
  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.innerHTML = '<span class="empty-icon" aria-hidden="true">↗</span><strong>Nothing here yet</strong><span>Your calculations will show up here.</span>';
    historyList.append(empty);
    return;
  }

  history.forEach((item, index) => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.type = "button";
    button.dataset.historyIndex = String(index);

    const copy = document.createElement("span");
    copy.className = "history-item-copy";
    const source = document.createElement("span");
    source.className = "history-item-expression";
    source.textContent = displaySource(item.source);
    const time = document.createElement("span");
    time.className = "history-item-time";
    time.textContent = item.timestamp ? new Date(item.timestamp).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "";
    copy.append(source, time);

    const result = document.createElement("span");
    result.className = "history-item-result";
    result.textContent = item.result;
    button.append(copy, result);
    historyList.append(button);
  });
}

function updateMemoryIndicator() {
  memoryIndicator.textContent = memory !== 0 ? "M" : "";
}

function handleAction(action) {
  if (action === "clear") clear();
  if (action === "sign") toggleSign();
  if (action === "percent") applyPercent();
  if (action === "equals") calculate();
  if (action === "backspace") {
    expression = expression.slice(0, -1);
    justEvaluated = false;
    displayExpression();
    updatePreview();
  }
  if (action === "square" || action === "reciprocal") {
    try {
      const value = getCurrentValue();
      replaceWithValue(action === "square" ? value * value : 1 / value);
    } catch (error) {
      showError(error.message);
    }
  }
  if (action.startsWith("memory-")) {
    try {
      if (action === "memory-clear") memory = 0;
      if (action === "memory-recall") {
        expression = formatNumber(memory);
        justEvaluated = false;
        displayExpression();
        resultElement.textContent = expression;
      }
      if (action === "memory-add") memory += getCurrentValue();
      if (action === "memory-subtract") memory -= getCurrentValue();
      if (!Number.isFinite(memory)) throw new Error("Memory value is out of range");
      saveStoredValue(MEMORY_KEY, memory);
      updateMemoryIndicator();
    } catch (error) {
      showError(error.message);
    }
  }
}

calculator.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || !calculator.contains(button)) return;
  if (button.dataset.value !== undefined) appendValue(button.dataset.value);
  if (button.dataset.action) handleAction(button.dataset.action);
});

scientificToggle.addEventListener("click", () => {
  const enabled = scientificToggle.getAttribute("aria-pressed") !== "true";
  scientificToggle.setAttribute("aria-pressed", String(enabled));
  scientificKeys.hidden = !enabled;
  modeLabel.textContent = enabled ? "SCIENTIFIC" : "STANDARD";
});

historyButton.addEventListener("click", () => {
  historyPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  historyPanel.focus({ preventScroll: true });
});

clearHistoryButton.addEventListener("click", () => {
  history = [];
  saveStoredValue(HISTORY_KEY, history);
  renderHistory();
});

historyList.addEventListener("click", (event) => {
  const item = event.target.closest("[data-history-index]");
  if (!item) return;
  const entry = history[Number(item.dataset.historyIndex)];
  if (!entry) return;
  expression = entry.result;
  justEvaluated = true;
  expressionElement.textContent = "";
  resultElement.textContent = entry.result;
});

function applyTheme(isDark) {
  document.body.classList.toggle("dark-theme", isDark);
  themeButton.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
  themeButton.innerHTML = isDark
    ? '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
    : '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.4 8.4 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z"/></svg>';
}

const savedTheme = readStoredValue(THEME_KEY, "light") === "dark";
applyTheme(savedTheme);
themeButton.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark-theme");
  applyTheme(isDark);
  try {
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  } catch {
    showStorageWarning();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.matches("input, textarea, select, [contenteditable='true']")) return;
  if (/^[0-9.]$/.test(event.key)) {
    appendValue(event.key);
  } else if (["+", "-", "*", "/", "^", "(", ")"].includes(event.key)) {
    appendValue(event.key);
  } else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculate();
  } else if (event.key === "Backspace") {
    handleAction("backspace");
  } else if (event.key === "Escape") {
    clear();
  } else if (event.key === "%") {
    applyPercent();
  }
});

function addChatMessage(message, isUser) {
  const row = document.createElement("div");
  row.className = `chat-message ${isUser ? "user-message" : "assistant-message"}`;
  if (!isUser) {
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "✳";
    row.append(avatar);
  }
  const text = document.createElement("p");
  text.textContent = message;
  row.append(text);
  chatMessages.append(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function getAssistantResponse(message) {
  const percentMatch = message.match(/(-?(?:\d+\.?\d*|\.\d+))\s*(?:%|percent)\s*of\s*(-?(?:\d+\.?\d*|\.\d+))/i);
  if (percentMatch) {
    const percent = Number(percentMatch[1]);
    const amount = Number(percentMatch[2]);
    const result = formatNumber(percent / 100 * amount);
    return `${percent}% of ${amount} is ${result}. I worked it out as ${percent} ÷ 100 × ${amount}.`;
  }

  const expressionText = message
    .replace(/^(?:hey\s+)?(?:what is|calculate|compute|solve|please calculate)\s*/i, "")
    .replace(/[?=]+\s*$/, "")
    .trim();
  if (/\d/.test(expressionText) && /^[\d\s.+\-*/^()a-z]+$/i.test(expressionText)) {
    try {
      return `That comes to ${formatNumber(evaluate(expressionText))}.`;
    } catch {
      return "I couldn't parse that calculation. Try a number expression such as (24 + 6) ÷ 3, or ask for a percentage.";
    }
  }

  return "I can help with arithmetic, scientific expressions, and percentages. Try “15% of 240” or enter an expression like “sqrt(144) + 8”.";
}

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  addChatMessage(message, true);
  chatInput.value = "";
  addChatMessage(getAssistantResponse(message), false);
  chatInput.focus();
});

document.querySelectorAll(".chat-suggestion").forEach((suggestion) => {
  suggestion.addEventListener("click", () => {
    chatInput.value = suggestion.textContent;
    chatForm.requestSubmit();
  });
});

const calculatorWorkspace = document.getElementById("calculatorWorkspace");
const converterPanel = document.getElementById("converter");
const converterCategory = document.getElementById("converterCategory");
const converterInput = document.getElementById("converterInput");
const converterFrom = document.getElementById("converterFrom");
const converterTo = document.getElementById("converterTo");
const converterResult = document.getElementById("converterResult");

const converterUnits = {
  length: {
    units: { m: "Meters", km: "Kilometers", cm: "Centimeters", mi: "Miles", ft: "Feet" },
    toBase: { m: 1, km: 1000, cm: 0.01, mi: 1609.344, ft: 0.3048 }
  },
  mass: {
    units: { kg: "Kilograms", g: "Grams", lb: "Pounds", oz: "Ounces" },
    toBase: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 }
  },
  temperature: {
    units: { c: "Celsius", f: "Fahrenheit", k: "Kelvin" },
    toBase: null
  }
};

function populateConverterUnits() {
  const category = converterCategory.value;
  const units = converterUnits[category].units;
  const entries = Object.entries(units);
  converterFrom.replaceChildren();
  converterTo.replaceChildren();
  entries.forEach(([value, label], index) => {
    converterFrom.add(new Option(label, value));
    converterTo.add(new Option(label, value));
  });
  converterTo.selectedIndex = Math.min(1, entries.length - 1);
}

function convertTemperature(value, from, to) {
  let celsius = from === "c" ? value : from === "f" ? (value - 32) * 5 / 9 : value - 273.15;
  if (to === "c") return celsius;
  if (to === "f") return celsius * 9 / 5 + 32;
  return celsius + 273.15;
}

function updateConverter() {
  const category = converterCategory.value;
  const value = Number(converterInput.value);
  if (!Number.isFinite(value)) {
    converterResult.textContent = "Enter a number";
    return;
  }
  let converted;
  if (category === "temperature") {
    converted = convertTemperature(value, converterFrom.value, converterTo.value);
  } else {
    const factors = converterUnits[category].toBase;
    converted = value * factors[converterFrom.value] / factors[converterTo.value];
  }
  converterResult.textContent = formatNumber(converted);
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    modeButtons.forEach((item) => item.classList.toggle("active", item === button));
    const mode = button.dataset.mode;
    const isConverter = mode === "converter";
    calculatorWorkspace.hidden = isConverter;
    converterPanel.hidden = !isConverter;
    scientificToggle.hidden = isConverter;
    if (mode === "scientific") {
      scientificToggle.setAttribute("aria-pressed", "true");
      scientificKeys.hidden = false;
      modeLabel.textContent = "SCIENTIFIC";
      clear();
    } else if (isConverter) {
      modeLabel.textContent = "CONVERTER";
      populateConverterUnits();
      updateConverter();
    } else {
      scientificToggle.setAttribute("aria-pressed", "false");
      scientificKeys.hidden = true;
      modeLabel.textContent = "STANDARD";
      clear();
    }
  });
});

converterCategory.addEventListener("change", populateConverterUnits);
converterCategory.addEventListener("change", updateConverter);
converterInput.addEventListener("input", updateConverter);
converterFrom.addEventListener("change", updateConverter);
converterTo.addEventListener("change", updateConverter);
populateConverterUnits();
updateConverter();

renderHistory();
updateMemoryIndicator();
