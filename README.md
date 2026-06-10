# GATE CSE Platform — v3

Full MERN stack GATE exam platform with study material library, AI explanations, image uploads, and PDF viewer.

---

## 🚀 Quick Start

```bash
npm run install-all   # installs all dependencies
npm run dev           # starts frontend (3000) + backend (5000)
```

---

## ⚙️ Environment Setup

### `server/.env`
```env
MONGO_URI=mongodb://localhost:27017/gate-platform
JWT_SECRET=any_long_random_string
ADMIN_USERNAME=admin
ADMIN_PASSWORD=yourpassword
PORT=5000

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=abcdefghijklmnopqrstuvwxyz

GOOGLE_DRIVE_FOLDER_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz
GOOGLE_CLIENT_EMAIL=gate-app@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEv...\n-----END PRIVATE KEY-----\n"
```

### `client/.env`
```env
REACT_APP_GROQ_API_KEY=gsk_...
REACT_APP_GEMINI_API_KEY=AIza...
REACT_APP_OPENAI_API_KEY=sk-...
```

---

## 🖼 Cloudinary Setup (Question Images) — 5 minutes

**Step 1: Create free account**
→ Go to https://cloudinary.com → Sign up (free, no credit card)

**Step 2: Get credentials**
→ Dashboard → top-right shows your Cloud Name, API Key, API Secret
→ Copy all three into `server/.env`

**Step 3: Done!**
Now you can upload images via Admin Panel → "Question Images" tab.
The URL you get goes into the `"image"` field in your question JSON.

---

## 📁 Google Drive Setup (Study Material PDFs) — 10 minutes

### Step 1: Create a Google Cloud Project
1. Go to https://console.cloud.google.com
2. Click "New Project" → name it "gate-platform" → Create
3. Make sure your new project is selected in the top dropdown

### Step 2: Enable Google Drive API
1. In left menu → "APIs & Services" → "Library"
2. Search "Google Drive API" → Click it → "Enable"

### Step 3: Create a Service Account
1. Left menu → "APIs & Services" → "Credentials"
2. Click "+ Create Credentials" → "Service Account"
3. Name: `gate-app` → Click "Create and Continue" → Done
4. Click on the service account you just created (in the list)
5. Go to "Keys" tab → "Add Key" → "Create new key" → JSON → Create
6. A JSON file downloads automatically — **keep this safe**

### Step 4: Get your credentials from the JSON file
Open the downloaded JSON. You need:
- `client_email` → paste as `GOOGLE_CLIENT_EMAIL` in `.env`
- `private_key` → paste as `GOOGLE_PRIVATE_KEY` in `.env`
  - Keep the entire key including `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----`
  - Replace actual newlines with `\n` OR just paste as-is inside double quotes

### Step 5: Create a Google Drive folder and share it
1. Go to https://drive.google.com
2. Create a new folder called "GATE Platform Materials"
3. Right-click the folder → "Share"
4. Paste your `client_email` from Step 4 → set role to "Editor" → Share
5. Click the folder → look at the URL:
   `https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz`
   The part after `/folders/` is your `GOOGLE_DRIVE_FOLDER_ID`
6. Paste it into `server/.env`

### Step 6: Done!
Uploaded PDFs will go into that shared Drive folder.
Students can view PDFs directly in the app (embedded viewer) or download them.

---

## 📋 Question JSON Format

```json
[
  {
    "subject": "Operating Systems",
    "topic": "CPU Scheduling",
    "year": 2023,
    "type": "MCQ",
    "question": "Which scheduling algorithm causes starvation?",
    "image": "https://res.cloudinary.com/yourcloud/image/upload/v123/gate-platform/questions/abc.png",
    "options": ["A. FCFS", "B. Round Robin", "C. Priority", "D. SJF"],
    "correct": "C",
    "marks": 1,
    "negative": 0.33,
    "order": 1
  },
  {
    "subject": "Algorithms",
    "topic": "Dynamic Programming",
    "year": 2023,
    "type": "NAT",
    "question": "Floyd-Warshall runs in O(V^?) — enter the exponent.",
    "image": null,
    "options": [],
    "correct": "3",
    "marks": 2,
    "negative": 0.66,
    "order": 2
  }
]
```

| Field | Required | Notes |
|-------|----------|-------|
| subject | ✓ | Groups questions |
| topic | ✓ | Sub-group within subject |
| year | fullmock only | null for topicwise |
| type | ✓ | "MCQ" or "NAT" |
| question | ✓ | The question text |
| image | | URL from Cloudinary or imgur, null if none |
| options | MCQ only | Array of 4 option strings |
| correct | ✓ | "A"/"B"/"C"/"D" for MCQ, number string for NAT |
| marks | | 1 or 2 (default 1) |
| negative | | 0.33 for 1-mark, 0.66 for 2-mark |
| order | | Sort order within paper |

---

## 🗂 Project Structure

```
gate-platform/
├── server/
│   ├── config/
│   │   ├── cloudinary.js     ← Cloudinary client
│   │   └── drive.js          ← Google Drive client
│   ├── models/
│   │   ├── Question.js
│   │   ├── Attempt.js
│   │   └── StudyMaterial.js  ← PDF metadata stored here
│   ├── routes/
│   │   ├── auth.js
│   │   ├── questions.js
│   │   ├── exams.js
│   │   ├── attempts.js
│   │   ├── analytics.js
│   │   └── upload.js         ← Image (Cloudinary) + PDF (Drive) + materials
│   ├── middleware/auth.js
│   ├── server.js
│   └── .env                  ← ALL SERVER CREDENTIALS HERE
│
├── client/
│   └── src/
│       ├── pages/
│       │   ├── LoginPage.js
│       │   ├── DashboardPage.js
│       │   ├── AdminPage.js      ← 4 tabs: Questions/Images/PDFs/Manage
│       │   ├── ExamsPage.js      ← GFG-style collapsible topics
│       │   ├── ExamPage.js       ← Resume, dynamic timer, images
│       │   ├── ReviewPage.js     ← AI explanation, start from last attempted
│       │   └── StudyPage.js      ← Sidebar tree + in-app PDF viewer
│       ├── components/Navbar.js
│       └── context/AuthContext.js
│   └── .env                  ← AI API KEYS HERE
│
├── sample-questions-fullmock.json
├── sample-questions-topicwise.json
└── README.md
```

---

## ✨ Feature Summary

| Feature | Details |
|---------|---------|
| Resume exam | Auto-saves every 15s, Continue button on exam list |
| Dynamic timer | 65Q = 3hr, scaled for more questions |
| AI Explanations | Auto-fetches on review, Groq→Gemini→OpenAI fallback |
| Question images | Upload to Cloudinary via admin, renders in exam+review |
| Study library | Upload PDFs → Google Drive → view in-app with sidebar tree |
| GFG-style UI | Subject → topic drill-down, row-based list |
| Negative marking | GATE standard: -1/3 for 1M, -2/3 for 2M |
| Notes per question | Survive retest, editable in exam + review |
| Analytics | Radar, bar, pie charts by subject/topic/year |
