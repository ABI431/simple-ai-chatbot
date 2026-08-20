# AI Chatbot

A clean, modern AI chatbot web app powered by Google's Gemini API. Built with
Flask, vanilla JavaScript, and a purple/blue "premium AI product" visual style.

![status](https://img.shields.io/badge/status-ready-8b5cf6)

## 🚀 LIVE APPLICATION 
https://simple-ai-chatbot-58cl.onrender.com/

## 1. Overview

This is a single-page chat application:

- Before you send a message, you see a minimal centered landing screen with
  an "Ask anything..." input.
- Once you send your first message, the screen transitions into a full
  conversation view - your messages on the right, the AI's replies on the
  left - with a input bar pinned to the bottom.
- The backend is a small Flask app that keeps each browser's conversation
  separate and sends it to Gemini with a carefully written system prompt so
  answers stay accurate, clear, and appropriately detailed.

## 2. Features

- Real-time chat with Google's `gemini-2.5-flash` model
- Per-browser-session conversation memory (see [How the memory works](#7-how-the-memory-works))
- Long-conversation handling: older messages are automatically summarized
  so requests stay fast and cheap
- Polished dark UI with glassmorphism input bar and ambient purple/blue glow
- Smooth transition from empty landing state → active chat state
- **Copy** button on every AI response
- **Read Aloud** button using the browser's built-in text-to-speech (no
  extra paid API)
- Animated "AI is thinking..." loading indicator
- **New Chat** button that resets the conversation without reloading the page
- Enter to send, Shift+Enter for a new line, auto-expanding input
- Friendly error messages (no stack traces ever shown to the user)
- Fully responsive - works on desktop, tablet, and mobile
- No API keys anywhere in the frontend or in git history

## 3. Technologies

- Python 3
- Flask
- Google Gemini API (`google-genai`)
- python-dotenv
- Gunicorn (production server)
- HTML / CSS / vanilla JavaScript (no frameworks)

## 4. Local setup

### Step 1 - Clone the project

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
```

(If you're starting from these files directly instead of a fresh clone, just
`cd` into the project folder.)

### Step 2 - Create a virtual environment

```bash
python -m venv venv
```

Activate it:

**Windows (Command Prompt):**
```bash
venv\Scripts\activate
```

**Windows (PowerShell):**
```bash
venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
source venv/bin/activate
```

### Step 3 - Install dependencies

```bash
pip install -r requirements.txt
```

### Step 4 - Add your Gemini API key

Copy the example env file:

```bash
cp .env.example .env
```

(On Windows: `copy .env.example .env`)

Open `.env` and paste in your real key from
[Google AI Studio](https://aistudio.google.com/apikey):

```
GEMINI_API_KEY=your_real_key_here
```

### Step 5 - Run the app

```bash
python app.py
```

Open your browser to:

```
http://127.0.0.1:5000
```

You should see the landing screen. Type a message and press Enter.

## 5. GitHub deployment

From inside the project folder:

```bash
git init
git add .
git commit -m "Initial commit: AI chatbot"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

Because `.env` is listed in `.gitignore`, your real API key will **not** be
uploaded - only `.env.example` (which has no real secret in it) gets pushed.
Double check with `git status` before your first commit if you're ever unsure.

## 6. Render deployment

1. Create a free account at [render.com](https://render.com) if you don't
   have one.
2. Click **New +** → **Web Service**.
3. Connect your GitHub account and select this repository.
4. Configure the service:
   - **Environment:** `Python 3`
   - **Build Command:**
     ```
     pip install -r requirements.txt
     ```
   - **Start Command:**
     ```
     gunicorn app:app
     ```
5. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` → your real Gemini API key
   - (optional) `FLASK_SECRET_KEY` → any random string, so sessions stay
     stable across restarts
6. Click **Create Web Service** and wait for the build/deploy to finish.
7. Once it's live, Render gives you a URL like
   `https://your-app-name.onrender.com` - open it and chat away.

Render automatically sets the `PORT` environment variable; `app.py` already
reads it (`os.getenv("PORT", 5000)`), so no changes are needed for
production.

## 7. How the memory works

The original script used one global string that every message got appended
to:

```python
conversation += "role: user\ntext: " + user_input + "\n"
```

That works for a single person typing in a terminal, but it breaks down for
a real website with multiple visitors, for three reasons:

1. **It's shared by everyone.** A single global variable is the same for
   every visitor. Two people chatting at once would end up mixing each
   other's messages into their own conversation.
2. **It's unstructured and fragile.** Hand-built strings like
   `"role: user\ntext: ..."` have no real structure - if a user's message
   happened to contain the text `role: bot`, it could confuse anything
   parsing it later. A list of `{role, text}` objects can't have that
   problem.
3. **It grows forever.** Nothing ever trims it, so a long conversation keeps
   sending more and more text to Gemini on every single turn - slower and
   more expensive over time.

### What this app does instead

- **Isolated per-session storage.** When you open the app, Flask gives your
  browser a small, random session ID stored in a signed cookie (the cookie
  itself never contains your conversation - just that ID). The server keeps
  a Python dictionary, `{ session_id: { messages: [...], summary: "" } }`,
  so your messages are never visible to anyone else's session.
- **Structured messages, not a string.** Each message is stored as
  `{"role": "user" | "assistant", "text": "..."}` in a real Python list.
  This is easy to reason about, easy to convert into whatever format the
  Gemini SDK wants, and impossible to "misparse."
- **Automatic summarization for long chats.** Once a conversation passes
  24 messages, the app folds everything except the most recent 16 messages
  into a short running summary (one extra, lightweight Gemini call), and
  keeps sending that summary + the recent messages instead of the entire
  history. This keeps each request fast and bounded in size while the AI
  still "remembers" the gist of everything earlier in the chat.
- **Why not a database?** For a single chat session during one visit, an
  in-memory dictionary is simpler, faster, and needs zero setup. The
  trade-off: if the server process restarts, in-progress conversations are
  lost, and this simple approach assumes a single server process. If you
  later need conversations to survive restarts or to run multiple server
  instances behind a load balancer, that's the point where swapping the
  in-memory store for something like Redis or a small database becomes
  genuinely worth the added complexity - this version intentionally keeps
  things simple until you actually need that.

## Project structure

```
ai-chatbot/
│
├── app.py                # Flask app, Gemini calls, conversation memory
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
│
├── templates/
│   └── index.html        # Page markup (landing state + chat state)
│
└── static/
    ├── style.css          # Dark/purple glassmorphism visual design
    └── script.js          # Chat logic, copy/read-aloud, new chat, etc.
```

## Troubleshooting

- **"The server is missing its GEMINI_API_KEY"** - you haven't created a
  `.env` file, or it doesn't contain a real key. See [Step 4](#step-4---add-your-gemini-api-key).
- **Nothing happens when I press Enter** - check your browser console
  (F12) for errors; make sure the Flask server is actually running.
- **Read Aloud does nothing** - some browsers require a user gesture before
  allowing speech synthesis, and voices can vary by OS/browser. Try a
  different browser if it doesn't work at all.
