Ah, I understand! Because I split the text, it got cut off. 

I have combined the **entire** content into a single copyable box below. 

### What to do now:
1.  Click **"Copy"** on the box below to copy everything at once.
2.  Go back to your GitHub README edit box, delete everything inside, paste this in, and click the green **Commit changes** button.

```markdown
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

```
┌─────────────────────────────────────────────────────┐
│                    Parent Browser                    │
│                                                      │
│  ┌─────────────┐    ┌──────────────────────────┐    │
│  │ Dashboard   │    │    Add/Edit Medicine     │    │
│  │ (index.html)│    │     (#panel-add-med)     │    │
│  │             │    │                          │    │
│  │ Today view  │    │ Stepped card categories  │    │
│  │ Vitals cards│    │ 44px+ tap preset buttons │    │
│  │ Log feeds   │    │ Pill shapes picker       │    │
│  └──────┬──────┘    └──────────┬────────────────┘   │
│         │                      │                     │
└─────────┼──────────────────────┼─────────────────────┘
          │                      │
          ▼                      ▼
┌─────────────────────────────────────────────────────┐
│                    Firebase / Sandbox               │
│                                                      │
│  /cabinets/{userId}   /medications   /activityLogs   │
│  (Real-time sync)   (Low stock alert)  (Real-time)  │
└─────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────┐
│   Web Speech API    │
│  Voice-guided logs  │
│  & text-to-speech   │
└─────────────────────┘
```

---

## Database Schema

**cabinets** — one document per user context, tracks owner info, current vitals, and targets
```json
{
  "ownerUid": "user_id_string_here",
  "ownerName": "John Doe",
  "role": "senior",
  "vitalsTargets": {
    "bpSystolicMax": 130,
    "bpDiastolicMax": 80,
    "heartRateMin": 60,
    "heartRateMax": 100,
    "bloodGlucoseMin": 70,
    "bloodGlucoseMax": 140,
    "weightGoal": 75.0,
    "waterGoal": 2.0,
    "activityGoal": 30
  },
  "currentVitals": {
    "bloodPressure": "120/80 mmHg",
    "heartRate": "72 bpm",
    "bloodGlucose": "98 mg/dL",
    "insulinDose": "2 Units",
    "weight": "74.5 kg",
    "waterIntake": "1.2 Liters",
    "activeMinutes": "20 mins",
    "lastUpdated": "10:15 AM"
  }
}
```

**medications** — sub-collection under a cabinet, tracks medicine info, shapes, colors, and stock
```json
{
  "id": "med_random_uuid",
  "name": "Metformin",
  "dose": "500 mg",
  "time": "08:00 AM",
  "period": "morning",
  "instruction": "Take with breakfast.",
  "status": "pending",
  "shape": "oval",
  "color": "blue",
  "stock": 30
}
```

**activityLogs** — sub-collection under a cabinet, chronological timeline of actions
```json
{
  "id": "log_random_uuid",
  "text": "Logged Blood Glucose as 98 mg/dL",
  "timestamp": "2026-06-09T10:20:00.000Z"
}
```

All tables have Row Level Security enabled. Sandbox fallback switches database operations to local storage automatically if no Firebase keys are configured.

---

## Local Development

```bash
git clone https://github.com/digitalshivraj/CareSync
cd CareSync
```

The application runs instantly in **Local Sandbox Mode** using local storage cache if no Firebase configuration keys are populated in `firebase-config.js`.

To start local development server using the python command:
```bash
py automate.py serve
```

To run automated accessibility, structure, and quality checks:
```bash
py automate.py check
```

To auto-format code formatting and clean up trailing spaces:
```bash
py automate.py format
```

Open [http://localhost:8000](http://localhost:8000) in your web browser.

---

## File Structure

```
CareSync
├── index.html                # Main interface markup & modals
├── index.css                 # Premium Obsidian & mobile-responsive CSS
├── app.js                    # Symmetric view routing & Speech controller
├── firebase-config.js        # Firebase credentials config template
├── automate.py               # Local dev server, audit checks, and formatter
├── index-light-v3.css        # Formatted production stylesheet copy
└── app-light-v3.js           # Formatted production script copy
```

---

## Project Status

🟢 **Live** — Deployed on caresync-f6f24.web.app  
🟢 **Sandbox fallbacks** — Full mock capabilities when offline/no keys  
🟡 **Prescription Scanner** — Simulation mockup complete, OCR scanner pending  
⚪ **iOS/Android Shell** — Mobile build wrapper not yet initiated  

---

*Built by [@digitalshivraj](https://github.com/digitalshivraj)*
```
