const assistantOpen = document.querySelector("#assistant-open");
const assistantPanel = document.querySelector("#assistant-panel");
const assistantClose = document.querySelector("#assistant-close");
const assistantForm = document.querySelector("#assistant-form");
const assistantInput = document.querySelector("#assistant-input");
const assistantMessages = document.querySelector("#assistant-messages");

function addMessage(text, kind) {
  const message = document.createElement("p");
  message.className = `assistant-message ${kind === "user" ? "user-message" : ""}`;
  message.textContent = text;
  assistantMessages.append(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
  return message;
}

function toggleAssistant(open) {
  assistantPanel.hidden = !open;
  assistantOpen.setAttribute("aria-expanded", String(open));
  if (open) assistantInput.focus();
}

assistantOpen.addEventListener("click", () => toggleAssistant(assistantPanel.hidden));
assistantClose.addEventListener("click", () => toggleAssistant(false));
assistantForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = assistantInput.value.trim();
  if (!message) return;
  addMessage(message, "user");
  assistantInput.value = "";
  const pending = addMessage(document.documentElement.lang === "ar" ? "لحظة، أراجع سؤالك…" : "Thinking…", "assistant");
  assistantForm.querySelector("button").disabled = true;
  try {
    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "assistant unavailable");
    pending.textContent = data.answer;
  } catch {
    pending.textContent = document.documentElement.lang === "ar"
      ? "المساعد غير مهيأ بعد. يلزم إعداد مفتاح Google AI Studio على الخادم."
      : "The assistant isn’t configured yet. Add the Google AI Studio key to the server environment.";
  } finally {
    assistantForm.querySelector("button").disabled = false;
  }
});
