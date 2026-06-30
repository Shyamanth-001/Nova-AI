# 🚀 Nova AI – Your Intelligent Productivity Companion

> **Nova AI** is an AI-powered task management and productivity assistant built using **Google AI Studio** and **Gemini API**. It helps users overcome procrastination, intelligently prioritize tasks, and stay productive through personalized AI guidance, Rescue Mode, and adaptive learning.

---

## 🌟 Overview

Traditional task management applications focus mainly on reminders and checklists. Nova AI goes beyond that by acting as an intelligent productivity coach that understands your workload, learns your work habits, and provides personalized recommendations to help you complete tasks before deadlines.

Whether you add tasks through **text, voice, or images**, Nova AI automatically organizes, prioritizes, and guides you through your work using Google's Gemini AI.

---

## ✨ Features

- 🤖 AI-powered task creation from **Text, Voice & Images**
- 📋 Automatic task categorization and deadline extraction
- 🎯 Intelligent task prioritization
- 🚨 Rescue Mode for deadline-critical tasks
- 🧩 AI-generated micro-step breakdowns
- 💪 Personalized motivation based on mood and productivity history
- 🎯 Focus Mode for distraction-free work
- 📊 Productivity analytics dashboard
- 🏆 Life Saver Score & Achievement Badges
- 🔔 Smart in-app reminders and notifications
- 📈 Adaptive learning based on user behavior
- 💾 Local data persistence with future Firebase support

---

## 🧠 How It Works

### 1. Add Tasks
Users can create tasks using:
- ✍️ Text input
- 🎤 Voice notes
- 📷 Images (assignment photos, handwritten notes, etc.)

Gemini AI extracts:
- Task title
- Deadline
- Category
- Estimated completion time

---

### 2. Smart Prioritization

Nova AI calculates task priority using:
- Deadline urgency
- Estimated effort
- Snooze history
- User productivity patterns
- Available working time

The highest priority task is always recommended first.

---

### 3. Rescue Mode

When a deadline is approaching:

- Gemini breaks the task into smaller micro-steps
- Focus Mode removes distractions
- Countdown timers keep users on track
- Progress is tracked step-by-step

---

### 4. Motivation Engine

Before reminders, Nova AI checks the user's current mood.

Based on the response, Gemini generates:

- Personalized encouragement
- Actionable advice
- Small next steps
- Productivity tips

---

### 5. Adaptive Learning

Nova AI continuously learns:

- Preferred working hours
- Average completion time
- Frequently postponed tasks
- Rescue history
- Productivity trends

The application becomes smarter over time and provides increasingly personalized recommendations.

---

## 🏗️ Project Architecture

```
                 React Frontend
                        │
                        ▼
              Google Gemini API
                        │
        ┌───────────────┴───────────────┐
        │                               │
        ▼                               ▼
 Priority Engine                 AI Reasoning
(JavaScript Logic)            (Gemini API Calls)
        │                               │
        └───────────────┬───────────────┘
                        ▼
              Local Storage / IndexedDB
```

---

## 🛠️ Tech Stack

### Frontend
- React.js
- TypeScript
- Tailwind CSS
- HTML5
- CSS3

### Artificial Intelligence
- Google Gemini API
- Prompt Engineering
- Natural Language Processing (NLP)
- Gemini Multimodal AI

### Browser APIs
- Web Speech API
- File Upload API
- Local Storage / IndexedDB
- JavaScript Timers

### Development Tools
- Google AI Studio
- Visual Studio Code
- Git
- GitHub

---

## ☁️ Google Technologies Used

- Google AI Studio
- Google AI Studio Build
- Gemini API
- Gemini Multimodal AI

### Future Enhancements

- Firebase Firestore
- Firebase Authentication
- Firebase Cloud Messaging (FCM)
- Google Cloud Platform (GCP)

---

## 📁 Project Structure

```
src/
│
├── components/
├── pages/
├── hooks/
├── services/
│   ├── gemini/
│   ├── storage/
│   └── notification/
├── engine/
│   ├── priorityEngine.ts
│   ├── rescueEngine.ts
│   ├── badgeEngine.ts
│   ├── profileEngine.ts
│   └── motivationEngine.ts
├── utils/
├── types/
└── App.tsx
```

---

## 🚀 Getting Started

### Clone the Repository

```bash
git clone https://github.com/Shyamanth-001/Nova-AI.git
```

### Navigate to the Project

```bash
cd nova-ai
```

### Install Dependencies

```bash
npm install
```

### Start the Development Server

```bash
npm run dev
```

The application will be available at:

```
http://localhost:5173
```

---

## 📌 Future Improvements

- Firebase Authentication
- Firestore Cloud Database
- Push Notifications using Firebase Cloud Messaging
- Calendar Integration
- Google Tasks Integration
- Google Calendar Sync
- AI Productivity Insights
- Team Collaboration
- Cross-device Synchronization
- Dark Mode
- Mobile Application

---

## 🎯 Problem Solved

Nova AI addresses:

- Procrastination
- Poor task prioritization
- Last-minute deadline stress
- Lack of personalized productivity guidance
- Inefficient task planning

Instead of simply reminding users about tasks, Nova AI actively helps them complete their work through intelligent planning, adaptive learning, and personalized AI assistance.

---

## 👨‍💻 Team

Developed with ❤️ for hackathons and AI innovation.

---

## 📄 License

This project is intended for educational, research, and hackathon purposes.

---

## ⭐ Support

If you found this project useful, consider giving it a ⭐ on GitHub!

---

**Nova AI — Work Smarter. Stress Less.**
