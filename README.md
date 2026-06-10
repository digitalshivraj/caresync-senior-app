# CareSync

**Premium senior health and medication companion.**

CareSync is a senior-friendly health and medication companion app designed to simplify medication tracking and vitals logging. It features voice-guided logging, real-time family database sync, low stock alerts, and an AI prescription scanner simulation.

---

## Live App

🌐 **[caresync-f6f24.web.app](https://caresync-f6f24.web.app)**

---

## What it does

- **Dynamic Medication Timeline** — Senior-friendly timelines of Today's doses divided into Morning, Noon, Evening, and Night segments.
- **Smart Cabinet Inventory** — Dynamic list of stored medications, complete with low-stock warnings (<= 7 doses left) and refill alerts.
- **Symmetric Switcher Mode** — Seamlessly toggle between "You" (actionable Senior mode, purple layout) and "Caregiver Monitoring" (read-only monitoring view, teal layout with nudge reminder button).
- **Vitals Dashboard** — Easy tracking for blood pressure, heart rate, blood glucose, insulin dose, weight, water intake, and active minutes.
- **Voice AI Vitals Logging** — Hands-free vitals logging using browser-native Speech Recognition (Hinglish/English commands) and native Text-to-Speech confirmations.
- **Secure Family Circle Sync** — Share tracking state with caregivers and family members using secure, expiring 6-character invitation codes (no raw UID sharing).
- **Prescription Scanner** — Camera scanner overlay simulation to read prescription sheets and auto-populate medicine forms.

---

## Tech Stack

| Layer | Tech |
|---|---|
| Core Language | HTML5 + JavaScript (ES6+) |
| Database | Firebase Firestore (Real-time DB) / LocalStorage Sandbox |
| Authentication | Firebase Auth (Google, Email, Phone/PIN) |
| Styling | Vanilla CSS3 (Obsidian Dark & Light variables, 3D Glassmorphism) |
| Speech Engine | Web Speech API (Speech Recognition + Speech Synthesis) |
| Deployment | Firebase Hosting |

---

## Architecture
