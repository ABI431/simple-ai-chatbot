const menuBtn = document.getElementById("menuBtn");

const themeToggle = document.getElementById("themeToggle");
const lightMode = document.getElementById("lightMode");
const darkMode = document.getElementById("darkMode");


// Burger button → show/hide theme control
menuBtn.addEventListener("click", () => {
    themeToggle.classList.toggle("show");
});


// Light mode
lightMode.addEventListener("click", () => {

    document.body.classList.add("light-theme");

    lightMode.classList.add("active");
    darkMode.classList.remove("active");

    localStorage.setItem("theme", "light");
});


// Dark mode
darkMode.addEventListener("click", () => {

    document.body.classList.remove("light-theme");

    darkMode.classList.add("active");
    lightMode.classList.remove("active");

    localStorage.setItem("theme", "dark");
});

//Remember the user's choice
const savedTheme = localStorage.getItem("theme");

if (savedTheme === "light") {

    document.body.classList.add("light-theme");

    lightMode.classList.add("active");
    darkMode.classList.remove("active");

} else {

    document.body.classList.remove("light-theme");

    darkMode.classList.add("active");
    lightMode.classList.remove("active");
}

// ---------------------------------------------------------------------------
// AI Chatbot - Frontend logic
// ---------------------------------------------------------------------------
(() => {
  "use strict";

  const body = document.body;
  const landing = document.getElementById("landing");
  const chatView = document.getElementById("chatView");
  const messagesEl = document.getElementById("messages");
  const loadingRow = document.getElementById("loadingRow");
  const newChatBtn = document.getElementById("newChatBtn");

  const composerLanding = document.getElementById("composerLanding");
  const composerChat = document.getElementById("composerChat");
  const inputLanding = document.getElementById("messageInputLanding");
  const inputChat = document.getElementById("messageInputChat");
  const sendBtnLanding = document.getElementById("sendBtnLanding");
  const sendBtnChat = document.getElementById("sendBtnChat");

  const userTemplate = document.getElementById("userMessageTemplate");
  const aiTemplate = document.getElementById("aiMessageTemplate");

  let isSending = false;
  let hasStartedChat = false;
  let currentUtterance = null;

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  function formatTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function autoResize(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 160) + "px";
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // Minimal, safe markdown-ish renderer: escapes HTML first, then converts a
  // small, deliberate subset of markdown to tags. Because everything is
  // escaped before any tag is introduced, user/AI text can never inject
  // arbitrary HTML or scripts.
  function renderAiText(raw) {
    let text = escapeHtml(raw);

    // Fenced code blocks ```lang\ncode```
    text = text.replace(/```([a-zA-Z0-9]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      return `<pre><code>${code.replace(/\n$/, "")}</code></pre>`;
    });

    // Inline code
    text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");

    // Bold / italic
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

    // Split into blocks by blank lines, then handle lists vs paragraphs
    const blocks = text.split(/\n{2,}/);
    const html = blocks
      .map((block) => {
        const lines = block.split("\n").filter((l) => l.trim() !== "");
        if (lines.length === 0) return "";

        const isBulletList = lines.every((l) => /^\s*[-*]\s+/.test(l));
        const isNumberedList = lines.every((l) => /^\s*\d+[.)]\s+/.test(l));

        if (isBulletList) {
          const items = lines
            .map((l) => `<li>${l.replace(/^\s*[-*]\s+/, "")}</li>`)
            .join("");
          return `<ul>${items}</ul>`;
        }
        if (isNumberedList) {
          const items = lines
            .map((l) => `<li>${l.replace(/^\s*\d+[.)]\s+/, "")}</li>`)
            .join("");
          return `<ol>${items}</ol>`;
        }
        // Plain paragraph - preserve single line breaks
        return `<p>${lines.join("<br>")}</p>`;
      })
      .join("");

    return html || `<p></p>`;
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showError(message) {
    const el = document.createElement("div");
    el.className = "error-banner";
    el.textContent = message;
    messagesEl.appendChild(el);
    scrollToBottom();
  }

  // -------------------------------------------------------------------------
  // Rendering messages
  // -------------------------------------------------------------------------

  function addUserMessage(text) {
    const node = userTemplate.content.cloneNode(true);
    node.querySelector(".bubble-text").textContent = text;
    node.querySelector(".msg-time").textContent = formatTime();
    messagesEl.appendChild(node);
    scrollToBottom();
  }

  function addAiMessage(text) {
    const fragment = aiTemplate.content.cloneNode(true);
    const bubbleText = fragment.querySelector(".bubble-text");
    bubbleText.innerHTML = renderAiText(text);
    fragment.querySelector(".msg-time").textContent = formatTime();

    const msgEl = fragment.querySelector(".msg-ai");
    const copyBtn = fragment.querySelector(".copy-btn");
    const speakBtn = fragment.querySelector(".speak-btn");

    copyBtn.addEventListener("click", () => handleCopy(copyBtn, text));
    speakBtn.addEventListener("click", () => handleSpeak(speakBtn, text));

    messagesEl.appendChild(fragment);
    scrollToBottom();
    return msgEl;
  }

  function handleCopy(button, text) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        const defaultIcon = button.querySelector(".icon-default");
        const checkIcon = button.querySelector(".icon-check");
        const label = button.querySelector(".action-label");
        const originalLabel = label.textContent;

        defaultIcon.hidden = true;
        checkIcon.hidden = false;
        label.textContent = "Copied";
        button.classList.add("active");

        setTimeout(() => {
          defaultIcon.hidden = false;
          checkIcon.hidden = true;
          label.textContent = originalLabel;
          button.classList.remove("active");
        }, 1800);
      })
      .catch(() => showError("Couldn't copy to clipboard."));
  }

  function handleSpeak(button, text) {
    if (!("speechSynthesis" in window)) {
      showError("Read aloud isn't supported in this browser.");
      return;
    }

    const speakIcon = button.querySelector(".icon-speak");
    const stopIcon = button.querySelector(".icon-stop");
    const label = button.querySelector(".action-label");

    // If this button is currently speaking, stop it.
    if (button.classList.contains("active")) {
      window.speechSynthesis.cancel();
      resetSpeakButton(button, speakIcon, stopIcon, label);
      return;
    }

    // Stop any other message that might be reading.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    currentUtterance = utterance;

    utterance.onend = () => resetSpeakButton(button, speakIcon, stopIcon, label);
    utterance.onerror = () => resetSpeakButton(button, speakIcon, stopIcon, label);

    speakIcon.hidden = true;
    stopIcon.hidden = false;
    label.textContent = "Stop";
    button.classList.add("active");

    window.speechSynthesis.speak(utterance);
  }

  function resetSpeakButton(button, speakIcon, stopIcon, label) {
    speakIcon.hidden = false;
    stopIcon.hidden = true;
    label.textContent = "Listen";
    button.classList.remove("active");
  }

  // -------------------------------------------------------------------------
  // Sending messages
  // -------------------------------------------------------------------------

  function setSendingState(sending) {
    isSending = sending;
    sendBtnLanding.disabled = sending;
    sendBtnChat.disabled = sending;
    loadingRow.hidden = !sending;
    if (sending) scrollToBottom();
  }

  function transitionToChat() {
    if (hasStartedChat) return;
    hasStartedChat = true;
    body.classList.add("chat-active");
    landing.hidden = true;
    chatView.hidden = false;
    newChatBtn.hidden = false;
  }

  async function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text || isSending) return;

    transitionToChat();
    addUserMessage(text);
    inputLanding.value = "";
    inputChat.value = "";
    autoResize(inputLanding);
    autoResize(inputChat);
    setSendingState(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Sorry, something went wrong. Please try again.");
      }

      addAiMessage(data.response);
    } catch (err) {
      showError(err.message || "Sorry, something went wrong. Please try again.");
    } finally {
      setSendingState(false);
      inputChat.focus();
    }
  }

  // -------------------------------------------------------------------------
  // Composer wiring (shared behavior for both the landing + chat inputs)
  // -------------------------------------------------------------------------

  function wireComposer(form, textarea) {
    textarea.addEventListener("input", () => autoResize(textarea));

    textarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      sendMessage(textarea.value);
    });
  }

  wireComposer(composerLanding, inputLanding);
  wireComposer(composerChat, inputChat);

  // -------------------------------------------------------------------------
  // New chat
  // -------------------------------------------------------------------------

  newChatBtn.addEventListener("click", async () => {
    if (isSending) return;

    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    try {
      await fetch("/api/new-chat", { method: "POST" });
    } catch (err) {
      // Non-fatal - we still reset the UI locally even if this call fails.
      console.error("Failed to reset server-side conversation:", err);
    }

    messagesEl.innerHTML = "";
    hasStartedChat = false;
    body.classList.remove("chat-active");
    chatView.hidden = true;
    newChatBtn.hidden = true;
    landing.hidden = false;
    inputLanding.value = "";
    inputChat.value = "";
    autoResize(inputLanding);
    inputLanding.focus();
  });

  // Focus the landing input on load for a fast start.
  inputLanding.focus();
})();
