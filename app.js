// CareSync Unified Symmetric Controller - Redesign Edition

// 1. Core State variables
let medications = [];
let vitalsStore = {
    bloodPressure: "Not Logged",
    heartRate: "Not Logged",
    bloodGlucose: "Not Logged",
    insulinDose: "Not Logged",
    weight: "Not Logged",
    waterIntake: "Not Logged",
    activeMinutes: "Not Logged"
};

let vitalsTargets = {
    bpSystolicMax: 130,
    bpDiastolicMax: 80,
    heartRateMin: 60,
    heartRateMax: 100,
    bloodGlucoseMax: 140,
    bloodGlucoseMin: 70,
    weightGoal: 75,
    waterGoal: 2.0, // Liters
    activityGoal: 30 // minutes
};

let familyNetwork = [];
let companionSettings = {
    muted: false,
    rate: 0.9,
    voiceName: ""
};

let currentUser = null;
let userProfile = null;
let activeCabinetId = "";
let activeSwitcherContext = "you"; // "you" or "caregiver"
let firebaseDb = null;
let isCloudMode = false;
let editingMedId = null;

// Subscriptions
let firestoreUnsubscribeMeds = null;
let firestoreUnsubscribeVitals = null;
let firestoreUnsubscribeLogs = null;
let firestoreUnsubscribeFamily = null;

// Speech Recognition Config
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    recognition.interimResults = false;
}

// 2. DOM Queries
const loginScreen = document.getElementById("login-screen");
const mainAppDashboard = document.getElementById("main-app-dashboard");
const clockEl = document.getElementById("header-clock");
const switcherRow = document.getElementById("global-person-switcher");

const addMedModal = document.getElementById("panel-add-med");
const addMedForm = document.getElementById("add-med-form");
const btnCancelAddMed = document.getElementById("btn-cancel-add-med");

const btnVitalsMic = document.getElementById("btn-vitals-mic");
const voiceOverlay = document.getElementById("voice-overlay");
const voiceOverlayTranscript = document.getElementById("voice-overlay-transcript");
const btnCloseVoiceModal = document.getElementById("btn-close-voice-modal");

const scannerOverlay = document.getElementById("scanner-overlay");
const btnScanPrescription = document.getElementById("btn-scan-prescription");
const btnCloseScannerModal = document.getElementById("btn-close-scanner-modal");

const uploadPrescOverlay = document.getElementById("upload-presc-overlay");
const inputPrescriptionFile = document.getElementById("input-prescription-file");
const btnCloseUploadModal = document.getElementById("btn-close-upload-modal");

const vitalsSettingsModal = document.getElementById("vitals-settings-modal");
const vitalsSettingsForm = document.getElementById("vitals-settings-form");
const btnCancelVitalsSettings = document.getElementById("btn-cancel-vitals-settings");

const familyMemberModal = document.getElementById("family-member-modal");
const familyMemberForm = document.getElementById("family-member-form");
const btnCancelFamilyMember = document.getElementById("btn-cancel-family-member");

const roleSetupModal = document.getElementById("role-setup-modal");
const roleSetupForm = document.getElementById("role-setup-form");

const settingsModal = document.getElementById("settings-modal");
const selectSettingsLang = document.getElementById("select-settings-lang");
const selectSettingsUnits = document.getElementById("select-settings-units");
const settingsLogsFeed = document.getElementById("settings-logs-feed");
const btnSettingsClose = document.getElementById("btn-settings-close");
const btnSettingsLogout = document.getElementById("btn-settings-logout");
const btnOpenSettings = document.getElementById("btn-open-settings");

// Bottom Nav Buttons
const appBottomNav = document.getElementById("app-bottom-nav");
const btnTabToday = document.getElementById("nav-btn-today");
const btnTabMedicines = document.getElementById("nav-btn-medicines");
const btnTabHealth = document.getElementById("nav-btn-health");
const btnTabFamily = document.getElementById("nav-btn-family");

// Real-time clock refresh
function startClock() {
    const updateClock = () => {
        if (clockEl) {
            const now = new Date();
            let hours = now.getHours();
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12; // convert 0 to 12
            clockEl.textContent = `${hours}:${minutes} ${ampm}`;
        }
    };
    updateClock();
    setInterval(updateClock, 1000);
}

// 3. Tab Navigation swapping
function switchTab(tabName) {
    if (tabName !== "add-med") {
        localStorage.setItem(`caresync_active_tab_${currentUser ? currentUser.uid : 'default'}`, tabName);
    }

    const navButtons = document.querySelectorAll("#app-bottom-nav .nav-tab-btn");
    navButtons.forEach(btn => {
        if (btn.getAttribute("data-tab") === tabName) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    const panels = [
        { id: "panel-today", name: "today" },
        { id: "panel-medicines", name: "medicines" },
        { id: "panel-health", name: "health" },
        { id: "panel-family", name: "family" },
        { id: "panel-add-med", name: "add-med" }
    ];

    panels.forEach(p => {
        const el = document.getElementById(p.id);
        if (el) {
            if (p.name === tabName) {
                el.classList.add("active-tab-panel");
                el.style.display = "flex";
            } else {
                el.classList.remove("active-tab-panel");
                el.style.display = "none";
            }
        }
    });

    // Hide bottom nav if it's the add-med tab
    if (appBottomNav) {
        appBottomNav.style.display = tabName === "add-med" ? "none" : "flex";
    }

    // Toggle switcher row visibility: hide on Family and Add-Med tabs, show on others
    if (switcherRow) {
        switcherRow.style.display = (tabName === "family" || tabName === "add-med") ? "none" : "flex";
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 4. Switcher context loader
function updateSwitcherUI() {
    if (!switcherRow) return;
    switcherRow.innerHTML = "";

    // 1. রমেশ (You) tab
    const RameshBtn = document.createElement("button");
    RameshBtn.className = `switcher-tab-btn ${activeSwitcherContext === "you" ? "active" : ""}`;
    RameshBtn.innerHTML = `
        <span class="switcher-icon">👤</span>
        <span class="switcher-title">You</span>
        <span class="switcher-subtitle">${userProfile ? userProfile.name : "Ramesh"}</span>
    `;
    RameshBtn.addEventListener("click", () => {
        if (activeSwitcherContext !== "you") {
            activeSwitcherContext = "you";
            activeCabinetId = currentUser.uid;
            loadCabinetContext();
        }
    });
    switcherRow.appendChild(RameshBtn);

    // 2. Caregiver tab
    const caregiverBtn = document.createElement("button");
    caregiverBtn.className = `switcher-tab-btn ${activeSwitcherContext === "caregiver" ? "active-monitor" : ""}`;
    caregiverBtn.innerHTML = `
        <span class="switcher-icon">👁️</span>
        <span class="switcher-title">Caregiver</span>
        <span class="switcher-subtitle">Monitoring</span>
    `;
    caregiverBtn.addEventListener("click", () => {
        if (activeSwitcherContext !== "caregiver") {
            activeSwitcherContext = "caregiver";
            activeCabinetId = "node-caregiver";
            loadCabinetContext();
        }
    });
    switcherRow.appendChild(caregiverBtn);
}

function loadCabinetContext() {
    updateSwitcherUI();
    if (mainAppDashboard) {
        if (activeSwitcherContext === "caregiver") {
            mainAppDashboard.classList.add("switcher-monitoring-active");
        } else {
            mainAppDashboard.classList.remove("switcher-monitoring-active");
        }
    }
    if (isCloudMode) {
        setupCloudCabinetListeners();
    } else {
        loadSandboxCabinet();
    }
}

// 5. Database & Sandbox hybrid configurations
function loadSandboxCabinet() {
    const savedMeds = localStorage.getItem(`caresync_${activeCabinetId}_meds`);
    const savedVitals = localStorage.getItem(`caresync_${activeCabinetId}_vitals`);
    const savedTargets = localStorage.getItem(`caresync_${activeCabinetId}_targets`);
    const savedFamily = localStorage.getItem(`caresync_${activeCabinetId}_family`);

    if (savedMeds) {
        medications = JSON.parse(savedMeds);
    } else {
        // Prefill default mocks
        if (activeCabinetId === currentUser.uid) {
            medications = [
                {
                    id: "med-metformin",
                    name: "Metformin",
                    dose: "500 mg",
                    time: "08:00 AM",
                    period: "morning",
                    instruction: "Take with breakfast.",
                    shape: "oval",
                    color: "blue",
                    status: "pending",
                    stock: 4,
                    guidelineTags: ["With Water"]
                },
                {
                    id: "med-amlodipine",
                    name: "Amlodipine",
                    dose: "5 mg",
                    time: "02:00 PM",
                    period: "noon",
                    instruction: "Take at noon.",
                    shape: "round",
                    color: "white",
                    status: "pending",
                    stock: 30,
                    guidelineTags: ["With Water"]
                },
                {
                    id: "med-atorvastatin",
                    name: "Atorvastatin",
                    dose: "10 mg",
                    time: "09:00 PM",
                    period: "night",
                    instruction: "Take after dinner.",
                    shape: "capsule",
                    color: "orange",
                    status: "pending",
                    stock: 30,
                    guidelineTags: ["With Water"]
                },
                {
                    id: "med-vitamind",
                    name: "Vitamin D",
                    dose: "Once a week",
                    time: "08:00 AM",
                    period: "morning",
                    instruction: "Take on Sundays.",
                    shape: "capsule",
                    color: "yellow",
                    status: "pending",
                    stock: 12,
                    guidelineTags: ["With Water"]
                }
            ];
        } else {
            // Caregiver cabinet
            medications = [
                {
                    id: "med-metformin-cg",
                    name: "Metformin",
                    dose: "500 mg",
                    time: "08:00 AM",
                    period: "morning",
                    instruction: "Take with breakfast.",
                    shape: "oval",
                    color: "blue",
                    status: "taken",
                    stock: 28,
                    guidelineTags: ["With Water"]
                },
                {
                    id: "med-lisinopril-cg",
                    name: "Lisinopril",
                    dose: "10 mg",
                    time: "08:00 AM",
                    period: "morning",
                    instruction: "Take with breakfast.",
                    shape: "round",
                    color: "pink",
                    status: "pending",
                    stock: 30,
                    guidelineTags: ["With Water"]
                },
                {
                    id: "med-gabapentin-cg",
                    name: "Gabapentin",
                    dose: "300 mg",
                    time: "08:00 PM",
                    period: "night",
                    instruction: "Take before bed.",
                    shape: "capsule",
                    color: "yellow",
                    status: "pending",
                    stock: 30,
                    guidelineTags: ["With Water"]
                }
            ];
        }
        saveSandboxData();
    }

    if (savedVitals) {
        vitalsStore = JSON.parse(savedVitals);
    } else {
        if (activeCabinetId === currentUser.uid) {
            vitalsStore = {
                bloodPressure: "128/82 mmHg",
                heartRate: "72 bpm",
                bloodGlucose: "98 mg/dL",
                insulinDose: "2 Units",
                weight: "74.5 kg",
                waterIntake: "1.2 Liters",
                activeMinutes: "20 mins"
            };
        } else {
            vitalsStore = {
                bloodPressure: "120/80 mmHg",
                heartRate: "75 bpm",
                bloodGlucose: "105 mg/dL",
                insulinDose: "Not Logged",
                weight: "82.0 kg",
                waterIntake: "0.8 Liters",
                activeMinutes: "15 mins"
            };
        }
        saveSandboxData();
    }

    if (savedTargets) {
        vitalsTargets = JSON.parse(savedTargets);
    } else {
        if (activeCabinetId === currentUser.uid) {
            vitalsTargets = {
                bpSystolicMax: 130,
                bpDiastolicMax: 80,
                heartRateMin: 60,
                heartRateMax: 100,
                bloodGlucoseMax: 140,
                bloodGlucoseMin: 70,
                weightGoal: 75,
                waterGoal: 2.0,
                activityGoal: 30
            };
        } else {
            vitalsTargets = {
                bpSystolicMax: 135,
                bpDiastolicMax: 85,
                heartRateMin: 60,
                heartRateMax: 100,
                bloodGlucoseMax: 140,
                bloodGlucoseMin: 70,
                weightGoal: 80,
                waterGoal: 2.0,
                activityGoal: 30
            };
        }
        saveSandboxData();
    }

    if (savedFamily) {
        familyNetwork = JSON.parse(savedFamily);
    } else {
        if (activeCabinetId === currentUser.uid) {
            familyNetwork = [
                {id: "node-caregiver", name: "Caregiver", role: "Caregiver", permission: "manage", status: "accepted", shareStatus: true},
                {id: "node-james", name: "James", role: "Family", permission: "view", status: "accepted", shareStatus: true},
                {id: "node-sam", name: "Sam", nameLabel: "Sam", role: "Family", permission: "manage", status: "pending", shareStatus: false}
            ];
        } else {
            familyNetwork = [
                {id: "node-ramesh", name: "Ramesh", role: "Family", permission: "manage", status: "accepted", shareStatus: true}
            ];
        }
        saveSandboxData();
    }

    renderAllViews();
}

function saveSandboxData() {
    if (!activeCabinetId) return;
    localStorage.setItem(`caresync_${activeCabinetId}_meds`, JSON.stringify(medications));
    localStorage.setItem(`caresync_${activeCabinetId}_vitals`, JSON.stringify(vitalsStore));
    localStorage.setItem(`caresync_${activeCabinetId}_targets`, JSON.stringify(vitalsTargets));
    localStorage.setItem(`caresync_${activeCabinetId}_family`, JSON.stringify(familyNetwork));
}

// 6. DB write updates
function addCloudMedication(med) {
    if (isCloudMode && firebaseDb) {
        firebaseDb.collection("cabinets").doc(activeCabinetId)
            .collection("medications").doc(med.id).set(med)
            .then(() => {
                logToDiagnostics(`[Sync] Added medicine: ${med.name}`);
            });
    } else {
        medications.push(med);
        saveSandboxData();
        renderAllViews();
    }
}

function deleteCloudMedication(medId, medName) {
    if (isCloudMode && firebaseDb) {
        firebaseDb.collection("cabinets").doc(activeCabinetId)
            .collection("medications").doc(medId).delete()
            .then(() => {
                logToDiagnostics(`[Sync] Deleted medicine: ${medName}`);
            });
    } else {
        medications = medications.filter(m => m.id !== medId);
        saveSandboxData();
        renderAllViews();
    }
}

function updateCloudMedicationStatus(medId, status, medName, stockNum) {
    if (isCloudMode && firebaseDb) {
        firebaseDb.collection("cabinets").doc(activeCabinetId)
            .collection("medications").doc(medId).update({
                status: status,
                stock: stockNum
            })
            .then(() => {
                logToDiagnostics(`[Sync] Marked taken: ${medName}`);
            });
    } else {
        medications = medications.map(m => {
            if (m.id === medId) {
                return { ...m, status: status, stock: stockNum };
            }
            return m;
        });
        saveSandboxData();
        renderAllViews();
    }
}

function updateCloudVitalsTargets() {
    if (isCloudMode && firebaseDb) {
        firebaseDb.collection("cabinets").doc(activeCabinetId).update({
            vitalsTargets: vitalsTargets
        }).then(() => {
            logToDiagnostics("[Sync] Targets updated.");
        });
    } else {
        saveSandboxData();
        renderAllViews();
    }
}

function updateCloudVitals(message) {
    if (isCloudMode && firebaseDb) {
        firebaseDb.collection("cabinets").doc(activeCabinetId).update({
            vitals: vitalsStore
        }).then(() => {
            logToDiagnostics(`[Sync] Vitals updated: ${message}`);
        });
    } else {
        saveSandboxData();
        renderAllViews();
    }
}

// Logging helper for Settings tab feed
function logToDiagnostics(msg) {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const logText = `[${time}] ${msg}`;

    // Write sandbox sync logs to a separate key as well
    const logsKey = `caresync_${currentUser ? currentUser.uid : 'sandbox'}_diagnostics`;
    const logs = JSON.parse(localStorage.getItem(logsKey) || "[]");
    logs.push(logText);
    if (logs.length > 50) logs.shift(); // Keep last 50
    localStorage.setItem(logsKey, JSON.stringify(logs));

    renderDiagnosticsLogs();
}

function renderDiagnosticsLogs() {
    if (!settingsLogsFeed) return;
    const logsKey = `caresync_${currentUser ? currentUser.uid : 'sandbox'}_diagnostics`;
    const logs = JSON.parse(localStorage.getItem(logsKey) || "[]");
    settingsLogsFeed.innerHTML = logs.map(line => `<div class="log-feed-line" style="font-size:12px; font-family:monospace; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05);">${line}</div>`).reverse().join("");
}

// 7. Render functions for dashboard views
function renderAllViews() {
    renderTodayTab();
    renderMedicinesTab();
    renderHealthTab();
    renderFamilyTab();
}

function renderTodayTab() {
    const nextDoseCard = document.getElementById("today-next-dose-card");
    const laterDosesList = document.getElementById("today-later-doses-list");
    const sectionLaterToday = document.getElementById("section-later-today");
    const caregiverPeekCard = document.getElementById("caregiver-peek-card");

    if (!nextDoseCard) return;

    // Filter today's medications
    const sortedMeds = [...medications].sort((a, b) => a.time.localeCompare(b.time));

    if (sortedMeds.length === 0) {
        nextDoseCard.innerHTML = `
            <div class="empty-timeline-state" style="padding: 30px; text-align: center;">
                <span class="empty-icon" style="font-size:48px;">📭</span>
                <p style="font-size: 18px; margin: 12px 0 0 0; color: var(--text-secondary);">You have no medicines added yet. Tap the Medicines tab below to add your first one.</p>
            </div>
        `;
        if (laterDosesList) laterDosesList.innerHTML = "";
        if (sectionLaterToday) sectionLaterToday.style.display = "none";
        if (caregiverPeekCard) caregiverPeekCard.style.display = "none";
        return;
    }

    // Next dose: Find the first pending medication, or the first upcoming med
    let nextMed = sortedMeds.find(m => m.status === "pending");
    if (!nextMed) {
        nextMed = sortedMeds[0]; // Fallback to first if all taken/missed
    }

    let pillClass = "shape-round-white";
    if (nextMed.shape === "round" && nextMed.color === "pink") pillClass = "shape-round-pink";
    else if (nextMed.shape === "capsule" && nextMed.color === "white") pillClass = "shape-capsule-white";
    else if (nextMed.shape === "capsule" && nextMed.color === "orange") pillClass = "shape-capsule-orange";
    else if (nextMed.shape === "capsule" && nextMed.color === "yellow") pillClass = "shape-capsule-yellow";
    else if (nextMed.shape === "oval" && nextMed.color === "blue") pillClass = "shape-oval-blue";

    let tagsHtml = "";
    if (nextMed.guidelineTags && nextMed.guidelineTags.length > 0) {
        tagsHtml = nextMed.guidelineTags.map(tag => `<span>🍽️ ${tag}</span>`).join(" · ");
    }

    let rightNowHeader = "⚡ RIGHT NOW";
    let confirmBtnText = "✓ I took it";
    let isTakenDisabled = false;
    let buttonColorStyle = "";

    if (activeSwitcherContext === "caregiver") {
        rightNowHeader = "👁️ MONITORING";
        confirmBtnText = "📢 Send Reminder";
    }

    if (nextMed.status === "taken") {
        confirmBtnText = "✓ Taken";
        isTakenDisabled = true;
        buttonColorStyle = "background:#059669; border-color:#047857; opacity:0.8; box-shadow:none; cursor:default;";
    } else if (nextMed.status === "missed") {
        confirmBtnText = "⚠️ Missed";
        isTakenDisabled = true;
        buttonColorStyle = "background:#dc2626; border-color:#b91c1c; opacity:0.8; box-shadow:none; cursor:default;";
    } else if (nextMed.status === "skipped") {
        confirmBtnText = "⏳ Skipped";
        isTakenDisabled = true;
        buttonColorStyle = "background:#4b5563; border-color:#374151; opacity:0.8; box-shadow:none; cursor:default;";
    }

    nextDoseCard.innerHTML = `
        <div class="right-now-header">${rightNowHeader}</div>
        <div class="right-now-details-row">
            <div class="right-now-pill-icon">
                <div class="pill-3d-render ${pillClass}" aria-hidden="true" style="transform: scale(0.75);"></div>
            </div>
            <div>
                <h4 class="right-now-name">${nextMed.name}</h4>
                <div class="right-now-dose">${nextMed.dose}</div>
            </div>
        </div>
        <div class="right-now-meta-row">
            <span>⏰ ${nextMed.time}</span>
            ${tagsHtml ? `<span>·</span> <span>${tagsHtml}</span>` : ""}
        </div>
        <button class="giant-confirm-btn" id="btn-today-confirm-take" ${isTakenDisabled ? 'disabled' : ''} style="${buttonColorStyle}">
            ${confirmBtnText}
        </button>
        <div class="secondary-dose-actions" style="${(isTakenDisabled || activeSwitcherContext === 'caregiver') ? 'display:none;' : ''}">
            <button class="snooze-dose-btn" id="btn-today-snooze">Snooze 15 min</button>
            <button class="skip-dose-btn" id="btn-today-skip">Skip</button>
        </div>
    `;

    // Bind Today next dose button actions
    const btnTake = document.getElementById("btn-today-confirm-take");
    if (btnTake && !isTakenDisabled) {
        btnTake.addEventListener("click", () => {
            if (activeSwitcherContext === "caregiver") {
                speakInstruction(`Reminder sent to Ramesh for ${nextMed.name}.`);
                alert(`Reminder sent to Ramesh for ${nextMed.name}.`);
            } else {
                let newStock = nextMed.stock;
                if (nextMed.stock !== undefined && nextMed.stock !== null && nextMed.stock > 0) {
                    newStock = nextMed.stock - 1;
                }
                updateCloudMedicationStatus(nextMed.id, "taken", nextMed.name, newStock);
                speakInstruction(`Great job! You took your ${nextMed.name}.`);
            }
        });
    }

    const btnSnooze = document.getElementById("btn-today-snooze");
    if (btnSnooze) {
        btnSnooze.addEventListener("click", () => {
            speakInstruction("Snoozing dose alert for 15 minutes.");
            alert("Reminder alert snoozed for 15 minutes.");
        });
    }

    const btnSkip = document.getElementById("btn-today-skip");
    if (btnSkip) {
        btnSkip.addEventListener("click", () => {
            updateCloudMedicationStatus(nextMed.id, "skipped", nextMed.name, nextMed.stock);
            speakInstruction(`Skipped dose of ${nextMed.name}.`);
        });
    }

    // Render Later Today list
    const laterMeds = sortedMeds.filter(m => m.id !== nextMed.id);
    if (laterMeds.length > 0) {
        if (sectionLaterToday) sectionLaterToday.style.display = "block";
        if (laterDosesList) {
            laterDosesList.innerHTML = laterMeds.map(med => {
                let sClass = "shape-round-white";
                if (med.shape === "round" && med.color === "pink") sClass = "shape-round-pink";
                else if (med.shape === "capsule" && med.color === "white") sClass = "shape-capsule-white";
                else if (med.shape === "capsule" && med.color === "orange") sClass = "shape-capsule-orange";
                else if (med.shape === "capsule" && med.color === "yellow") sClass = "shape-capsule-yellow";
                else if (med.shape === "oval" && med.color === "blue") sClass = "shape-oval-blue";

                let statusBadge = `<span class="later-dose-time-badge">${med.time}</span>`;
                if (med.status === "taken") statusBadge = `<span style="color:#10b981; font-weight:700;">✓ Taken</span>`;
                else if (med.status === "missed") statusBadge = `<span style="color:#ef4444; font-weight:700;">⚠️ Missed</span>`;
                else if (med.status === "skipped") statusBadge = `<span style="color:#9ca3af; font-weight:700;">Skipped</span>`;

                return `
                    <div class="later-dose-row">
                        <div class="later-dose-details">
                            <div style="width:30px; height:30px; position:relative; overflow:hidden;">
                                <div class="pill-3d-render ${sClass}" aria-hidden="true" style="transform: scale(0.45); top:-10px; left:-10px;"></div>
                            </div>
                            <div class="later-dose-text">
                                <span class="later-dose-name">${med.name}</span>
                                <span class="later-dose-meta">${med.dose}</span>
                            </div>
                        </div>
                        ${statusBadge}
                    </div>
                `;
            }).join("");
        }
    } else {
        if (sectionLaterToday) sectionLaterToday.style.display = "none";
    }

    // Caregiver today Peek Card (Show if Ramesh is active and links exist)
    if (caregiverPeekCard) {
        if (activeSwitcherContext === "you") {
            const cgMedsStr = localStorage.getItem("caresync_node-caregiver_meds");
            if (cgMedsStr) {
                const cgMeds = JSON.parse(cgMedsStr);
                const total = cgMeds.length;
                const taken = cgMeds.filter(m => m.status === "taken").length;
                const pending = cgMeds.filter(m => m.status === "pending").length;

                document.getElementById("caregiver-peek-summary").textContent = `${taken} of ${total} taken · ${pending} coming up`;
                caregiverPeekCard.style.display = "flex";
            } else {
                caregiverPeekCard.style.display = "none";
            }
        } else {
            caregiverPeekCard.style.display = "none";
        }
    }
}

function renderMedicinesTab() {
    const refillBanner = document.getElementById("medicines-refill-banner");
    const refillText = document.getElementById("medicines-refill-text");
    const medsList = document.getElementById("medicines-list");

    if (!medsList) return;

    if (medications.length === 0) {
        if (refillBanner) refillBanner.style.display = "none";
        medsList.innerHTML = `
            <div class="empty-timeline-state" style="padding: 30px; text-align: center;">
                <span class="empty-icon" style="font-size:48px;">📭</span>
                <p style="font-size: 18px; margin: 12px 0 0 0; color: var(--text-secondary);">Cabinet is empty.</p>
            </div>
        `;
        return;
    }

    // Check low stock meds
    const lowStockMeds = medications.filter(m => m.stock !== undefined && m.stock <= 7);
    if (lowStockMeds.length > 0 && refillBanner && refillText) {
        const sortedLow = [...lowStockMeds].sort((a, b) => a.stock - b.stock);
        refillText.textContent = `${sortedLow[0].name} — ${sortedLow[0].stock} doses left. Time to reorder.`;
        refillBanner.style.display = "flex";
    } else if (refillBanner) {
        refillBanner.style.display = "none";
    }

    medsList.innerHTML = "";
    medications.forEach(med => {
        let sClass = "shape-round-white";
        if (med.shape === "round" && med.color === "pink") sClass = "shape-round-pink";
        else if (med.shape === "capsule" && med.color === "white") sClass = "shape-capsule-white";
        else if (med.shape === "capsule" && med.color === "orange") sClass = "shape-capsule-orange";
        else if (med.shape === "capsule" && med.color === "yellow") sClass = "shape-capsule-yellow";
        else if (med.shape === "oval" && med.color === "blue") sClass = "shape-oval-blue";

        const row = document.createElement("div");
        row.className = "medicine-list-item";
        row.innerHTML = `
            <div class="med-item-details-group">
                <div style="width:40px; height:40px; position:relative; overflow:hidden;">
                    <div class="pill-3d-render ${sClass}" aria-hidden="true" style="transform: scale(0.55); top:-10px; left:-10px;"></div>
                </div>
                <div class="med-item-text">
                    <span class="med-item-name">${med.name} ${med.dose}</span>
                    <span class="med-item-schedule">${med.time} · ${med.instruction}</span>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
                ${med.stock <= 7 ? '<span style="color:#f59e0b; font-size:12px; font-weight:700;">⚠️ Low</span>' : ''}
                <span class="med-item-chevron">❯</span>
            </div>
        `;
        row.addEventListener("click", () => {
            openEditMedicationModal(med);
        });
        medsList.appendChild(row);
    });
}

function openEditMedicationModal(med) {
    editingMedId = med.id;
    document.getElementById("input-med-name").value = med.name;
    document.getElementById("input-med-dose").value = med.dose;
    document.getElementById("input-med-time").value = formatTimeForInput(med.time);
    document.getElementById("input-med-instruction").value = med.instruction.split(". ").slice(1).join(". ") || med.instruction;
    document.getElementById("input-med-shape").value = med.shape;
    document.getElementById("input-med-color").value = med.color;
    document.getElementById("input-med-stock").value = med.stock || 30;

    // Reset checkboxes
    ["morning", "noon", "evening", "night"].forEach(p => {
        document.getElementById(`chk-period-${p}`).checked = (med.period === p);
    });

    document.getElementById("tag-empty-stomach").checked = med.guidelineTags.includes("Empty Stomach");
    document.getElementById("tag-after-food").checked = med.guidelineTags.includes("After Meal");
    document.getElementById("tag-with-water").checked = med.guidelineTags.includes("With Water");
    document.getElementById("tag-avoid-milk").checked = med.guidelineTags.includes("Avoid Milk");

    const header = document.querySelector("#panel-add-med h2");
    if (header) header.textContent = "⚙️ Edit Medication";
    const btnSubmit = document.getElementById("btn-submit-add-med");
    if (btnSubmit) btnSubmit.textContent = "Save Changes";

    switchTab("add-med");
}

function formatTimeForInput(timeStr) {
    if (!timeStr) return "08:00";
    // Convert 08:00 AM or 9:00 PM to 24h string
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return "08:00";
    let h = parseInt(match[1], 10);
    const m = match[2];
    const ampm = match[3].toUpperCase();
    if (ampm === "PM" && h < 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
}

function renderHealthTab() {
    const bpEl = document.getElementById("val-bp");
    const pulseEl = document.getElementById("val-pulse");
    const glucoseEl = document.getElementById("val-glucose");
    const insulinEl = document.getElementById("val-insulin");
    const weightEl = document.getElementById("val-weight");
    const waterEl = document.getElementById("val-water");
    const activityEl = document.getElementById("val-activity");

    const bp = vitalsStore.bloodPressure || "Not Logged";
    const pulse = vitalsStore.heartRate || "Not Logged";
    const glucose = vitalsStore.bloodGlucose || "Not Logged";
    const insulin = vitalsStore.insulinDose || "Not Logged";
    const weight = vitalsStore.weight || "Not Logged";
    const water = vitalsStore.waterIntake || "Not Logged";
    const activity = vitalsStore.activeMinutes || "Not Logged";

    const bpSys = vitalsTargets.bpSystolicMax || 130;
    const bpDia = vitalsTargets.bpDiastolicMax || 80;
    const pulseMin = vitalsTargets.heartRateMin || 60;
    const pulseMax = vitalsTargets.heartRateMax || 100;
    const glucoseMin = vitalsTargets.bloodGlucoseMin || 70;
    const glucoseMax = vitalsTargets.bloodGlucoseMax || 140;
    const weightGoal = vitalsTargets.weightGoal || 75;
    const waterGoal = vitalsTargets.waterGoal || 2.0;
    const activityGoal = vitalsTargets.activityGoal || 30;

    if (bpEl) bpEl.innerHTML = `${bp} <div class="target-subtext">Doctor's target: &lt;${bpSys}/${bpDia} mmHg</div>`;
    if (pulseEl) pulseEl.innerHTML = `${pulse} <div class="target-subtext">Doctor's target: ${pulseMin}-${pulseMax} bpm</div>`;
    if (glucoseEl) glucoseEl.innerHTML = `${glucose} <div class="target-subtext">Doctor's target: ${glucoseMin}-${glucoseMax} mg/dL</div>`;
    if (insulinEl) insulinEl.innerHTML = `${insulin} <div class="target-subtext">Doctor's target: Log dosage</div>`;
    if (weightEl) weightEl.innerHTML = `${weight} <div class="target-subtext">Doctor's goal: ${weightGoal} kg</div>`;

    if (waterEl) {
        const waterNum = parseFloat(water.replace(/[^0-9.]/g, "")) || 0;
        const waterPct = Math.min((waterNum / waterGoal) * 100, 100);
        const waterBarHtml = `
            <div class="vital-progress-container" style="height:6px; background:rgba(0,0,0,0.2); border-radius:3px; overflow:hidden; margin-top:4px;">
                <div class="vital-progress-bar" style="width: ${waterPct}%; height:100%; background:var(--color-primary);"></div>
            </div>
            <div class="target-subtext">${waterNum} / ${waterGoal} Liters (${Math.round(waterPct)}%)</div>
        `;
        waterEl.innerHTML = `${water === "Not Logged" ? "Not Logged" : water.split(" ")[0] + " Liters"} ${waterBarHtml}`;
    }

    if (activityEl) {
        const actNum = parseFloat(activity.replace(/[^0-9.]/g, "")) || 0;
        const actPct = Math.min((actNum / activityGoal) * 100, 100);
        const actBarHtml = `
            <div class="vital-progress-container" style="height:6px; background:rgba(0,0,0,0.2); border-radius:3px; overflow:hidden; margin-top:4px;">
                <div class="vital-progress-bar" style="width: ${actPct}%; height:100%; background:var(--color-primary);"></div>
            </div>
            <div class="target-subtext">${actNum} / ${activityGoal} mins (${Math.round(actPct)}%)</div>
        `;
        activityEl.innerHTML = `${activity === "Not Logged" ? "Not Logged" : activity.split(" ")[0] + " mins"} ${actBarHtml}`;
    }
}

function renderFamilyTab() {
    const container = document.getElementById("family-network-nodes");
    if (!container) return;

    container.innerHTML = "";
    if (familyNetwork.length === 0) {
        container.innerHTML = `
            <p style="text-align:center; color:var(--text-secondary); font-size:16px; padding:20px;">
                Your circle is empty. Use the invite options below to connect with family or a caregiver.
            </p>
        `;
        return;
    }

    familyNetwork.forEach(node => {
        const item = document.createElement("div");
        item.style.display = "flex";
        item.style.alignItems = "center";
        item.style.justifyContent = "space-between";
        item.style.padding = "16px 14px";
        item.style.borderBottom = "1px solid var(--color-border)";

        let actionsHtml = "";
        if (node.status === "pending") {
            actionsHtml = `
                <div style="display:flex; gap:6px;">
                    <button class="accept-cg-btn" data-id="${node.id}" style="padding:6px 10px; background:var(--color-success); color:white; border:none; border-radius:6px; font-size:13px; font-weight:bold; cursor:pointer;">Accept</button>
                    <button class="decline-cg-btn" data-id="${node.id}" style="padding:6px 10px; background:var(--color-alert); color:white; border:none; border-radius:6px; font-size:13px; font-weight:bold; cursor:pointer;">Decline</button>
                </div>
            `;
        } else {
            actionsHtml = `
                <div style="display:flex; align-items:center; gap:8px;">
                    <select class="family-permission-select" data-id="${node.id}" style="padding:6px; background:rgba(0,0,0,0.3); border:1px solid var(--color-border); color:white; border-radius:6px; font-size:13px; cursor:pointer;">
                        <option value="manage" ${node.permission === 'manage' ? 'selected' : ''}>Can see & help</option>
                        <option value="view" ${node.permission === 'view' ? 'selected' : ''}>Can see only</option>
                    </select>
                    <button class="revoke-cg-btn" data-id="${node.id}" style="padding:6px 10px; background:rgba(239,68,68,0.1); color:#ef4444; border:1px solid rgba(239,68,68,0.3); border-radius:6px; font-size:13px; font-weight:bold; cursor:pointer;">Revoke</button>
                </div>
            `;
        }

        item.innerHTML = `
            <div style="display:flex; align-items:center; gap:12px;">
                <div style="width:40px; height:40px; background:var(--color-primary); color:white; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:bold;">${node.name.charAt(0)}</div>
                <div style="display:flex; flex-direction:column; gap:2px;">
                    <span style="font-size:16px; font-weight:700; color:#fff;">${node.name} (${node.role})</span>
                    <span style="font-size:12px; color:var(--text-muted);">${node.status === 'pending' ? 'Invited' : 'Connected'}</span>
                </div>
            </div>
            ${actionsHtml}
        `;
        container.appendChild(item);
    });

    // Bind event listeners for dropdowns and buttons
    document.querySelectorAll(".family-permission-select").forEach(sel => {
        sel.addEventListener("change", (e) => {
            const id = e.target.getAttribute("data-id");
            const permission = e.target.value;
            familyNetwork = familyNetwork.map(n => n.id === id ? { ...n, permission } : n);
            saveSandboxData();
            renderFamilyTab();
            logToDiagnostics(`Permission changed for member ID ${id} to ${permission}`);
        });
    });

    document.querySelectorAll(".revoke-cg-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            const member = familyNetwork.find(n => n.id === id);
            if (confirm(`Are you sure you want to revoke access for ${member ? member.name : 'this member'}?`)) {
                familyNetwork = familyNetwork.filter(n => n.id !== id);
                saveSandboxData();
                renderFamilyTab();
                logToDiagnostics(`Revoked access for member ID ${id}`);
                // Refresh switcher UI in case the revoked member was the caregiver monitor
                updateSwitcherUI();
            }
        });
    });

    document.querySelectorAll(".accept-cg-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            familyNetwork = familyNetwork.map(n => n.id === id ? { ...n, status: "accepted" } : n);
            saveSandboxData();
            renderFamilyTab();
            updateSwitcherUI();
            logToDiagnostics(`Accepted pending invite ID ${id}`);
        });
    });

    document.querySelectorAll(".decline-cg-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            familyNetwork = familyNetwork.filter(n => n.id !== id);
            saveSandboxData();
            renderFamilyTab();
            logToDiagnostics(`Declined pending invite ID ${id}`);
        });
    });
}

// 8. Voice command parser helper
function speakInstruction(text) {
    if (companionSettings.muted) {
        console.log(`[Companion Muted] Speech text: "${text}"`);
        return;
    }
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = companionSettings.rate || 0.9;
        window.speechSynthesis.speak(utterance);
    }
}

function parseVoiceCommand(text) {
    const textLower = text.toLowerCase();
    let parsedAny = false;
    let logMsg = "";

    // 1. Blood Pressure
    const bpMatch = textLower.match(/(\d{2,3})\s*(over|\/)\s*(\d{2,3})/);
    if (bpMatch) {
        vitalsStore.bloodPressure = `${bpMatch[1]}/${bpMatch[3]} mmHg`;
        logMsg += `Blood Pressure: ${vitalsStore.bloodPressure}. `;
        speakInstruction(`Logged blood pressure as ${bpMatch[1]} over ${bpMatch[3]}.`);
        parsedAny = true;
    }

    // 2. Heart rate
    const hrMatch = textLower.match(/(pulse|heart rate)\s*(is|at)?\s*(\d{2,3})/);
    if (hrMatch) {
        vitalsStore.heartRate = `${hrMatch[3]} bpm`;
        logMsg += `Heart Rate: ${vitalsStore.heartRate}. `;
        speakInstruction(`Logged heart rate as ${hrMatch[3]} beats per minute.`);
        parsedAny = true;
    }

    // 3. Glucose
    const glucoseMatch = textLower.match(/(glucose|blood sugar|sugar)\s*(is|at)?\s*(\d{2,3})/);
    if (glucoseMatch) {
        vitalsStore.bloodGlucose = `${glucoseMatch[3]} mg/dL`;
        logMsg += `Glucose: ${vitalsStore.bloodGlucose}. `;
        speakInstruction(`Logged glucose as ${glucoseMatch[3]} milligrams.`);
        parsedAny = true;
    }

    // 4. Weight
    const weightMatch = textLower.match(/(weight|kilos|kg)\s*(is|at)?\s*(\d{2,3})/);
    if (weightMatch) {
        vitalsStore.weight = `${weightMatch[3]} kg`;
        logMsg += `Weight: ${vitalsStore.weight}. `;
        speakInstruction(`Logged weight as ${weightMatch[3]} kilograms.`);
        parsedAny = true;
    }

    // 5. Water
    const waterMatch = textLower.match(/(water|liters|litres)\s*(is|at)?\s*(\d{1,2})/);
    if (waterMatch) {
        vitalsStore.waterIntake = `${waterMatch[3]} Liters`;
        logMsg += `Water intake: ${vitalsStore.waterIntake}. `;
        speakInstruction(`Logged hydration as ${waterMatch[3]} liters.`);
        parsedAny = true;
    }

    if (parsedAny) {
        updateCloudVitals(`Logged by voice: ${logMsg}`);
    } else {
        speakInstruction("Could not parse measurements. Please speak clearly.");
    }
}

// 9. Add Medication Controller
function submitAddMedication(name, dose, time, periods, customInstruction, shape, color, guidelineTags, stock) {
    const formattedHour = formatInputTime(time);
    const baseMedId = "med-" + Date.now();

    let fullInstructions = customInstruction || "";
    if (guidelineTags && guidelineTags.length > 0) {
        const tagsStr = guidelineTags.join(", ");
        fullInstructions = fullInstructions ? `${tagsStr}. ${fullInstructions}` : tagsStr;
    }
    if (!fullInstructions) {
        fullInstructions = "Take as directed";
    }

    const parsedStock = stock !== undefined && stock !== null ? parseInt(stock, 10) : 30;

    periods.forEach((period) => {
        const medId = `${baseMedId}-${period}`;
        const newMed = {
            id: medId,
            name: name,
            dose: dose,
            time: formattedHour,
            period: period,
            instruction: fullInstructions,
            guidelineTags: guidelineTags || [],
            shape: shape,
            color: color,
            stock: parsedStock,
            status: "pending",
            voiceText: `It is time to take your scheduled dose of ${name}. Take ${dose}.`
        };
        addCloudMedication(newMed);
    });

    const periodsLabel = periods.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(" and ");
    speakInstruction(`Added ${name} to your ${periodsLabel} schedule.`);
}

function formatInputTime(timeString) {
    if (!timeString) return "12:00 PM";
    const parts = timeString.split(":");
    if (parts.length < 2) return timeString;

    let hours = parseInt(parts[0], 10);
    let minutes = parseInt(parts[1], 10);

    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    minutes = minutes < 10 ? '0' + minutes : minutes;

    return `${hours}:${minutes} ${ampm}`;
}

// 10. Authentication Controller Functions
function handleUserLoginResolved() {
    if (!currentUser) return;

    // Check user profile name locally
    const cachedProfile = localStorage.getItem(`profile_${currentUser.uid}`);
    if (cachedProfile) {
        userProfile = JSON.parse(cachedProfile);
        setupDashboard();
    } else {
        userProfile = {
            name: currentUser.displayName || currentUser.email.split("@")[0],
            role: "senior",
            email: currentUser.email,
            created_at: new Date().toISOString()
        };
        localStorage.setItem(`profile_${currentUser.uid}`, JSON.stringify(userProfile));

        // Show onboarding modal to complete name
        if (roleSetupModal) {
            roleSetupModal.style.display = "flex";
            roleSetupModal.setAttribute("aria-hidden", "false");
            document.getElementById("input-role-setup-name").value = userProfile.name;
        }
    }
}

function setupDashboard() {
    if (roleSetupModal) {
        roleSetupModal.style.display = "none";
        roleSetupModal.setAttribute("aria-hidden", "true");
    }

    loginScreen.style.display = "none";
    loginScreen.setAttribute("aria-hidden", "true");
    mainAppDashboard.style.display = "flex";

    activeCabinetId = currentUser.uid;
    activeSwitcherContext = "you";

    // Populate active invite code if present
    const activeInvite = localStorage.getItem(`caresync_active_invite_${currentUser.uid}`);
    if (activeInvite) {
        const parsed = JSON.parse(activeInvite);
        if (parsed.expires > Date.now()) {
            const codeEl = document.getElementById("active-invite-code");
            if (codeEl) codeEl.textContent = parsed.code;
            const expEl = document.getElementById("invite-expiration-text");
            if (expEl) {
                const expiration = new Date(parsed.expires);
                expEl.textContent = `Valid until ${expiration.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} tomorrow`;
                expEl.style.display = "block";
            }
        }
    }

    if (appBottomNav) {
        appBottomNav.style.display = "flex";
        appBottomNav.classList.add("visible");
    }

    const savedTab = localStorage.getItem(`caresync_active_tab_${currentUser.uid}`);
    switchTab(savedTab || "today");
    loadCabinetContext();
    startClock();
}

function handleLocalSandboxLogin(email, password) {
    currentUser = {
        uid: "sandbox-uid-1234",
        email: email || "dad.caresync@gmail.com",
        displayName: "Ramesh"
    };
    localStorage.setItem("caresync_sandbox_user", JSON.stringify(currentUser));
    handleUserLoginResolved();
}

function handleLocalSandboxGoogleLogin() {
    currentUser = {
        uid: "sandbox-uid-1234",
        email: "dad.caresync@gmail.com",
        displayName: "Ramesh"
    };
    localStorage.setItem("caresync_sandbox_user", JSON.stringify(currentUser));
    handleUserLoginResolved();
}

function handleLogOut() {
    if (confirm("Are you sure you want to log out?")) {
        localStorage.removeItem("caresync_sandbox_user");
        currentUser = null;
        userProfile = null;
        activeCabinetId = "";

        if (appBottomNav) {
            appBottomNav.style.display = "none";
            appBottomNav.classList.remove("visible");
        }
        mainAppDashboard.style.display = "none";
        loginScreen.style.display = "flex";
        loginScreen.removeAttribute("style");

        if (settingsModal) {
            settingsModal.style.display = "none";
            settingsModal.setAttribute("aria-hidden", "true");
        }
    }
}

// 11. Event Listener Setup
function setupEventListeners() {
    // Auth Tab bindings
    const btnTabGoogle = document.getElementById("btn-tab-google");
    const btnTabEmail = document.getElementById("btn-tab-email");
    const btnTabPhone = document.getElementById("btn-tab-phone");

    const formGoogleContainer = document.getElementById("form-google-container");
    const formEmailContainer = document.getElementById("form-email-container");
    const formPhoneContainer = document.getElementById("form-phone-container");

    const googleBackBtns = document.querySelectorAll(".btn-tab-google-class, #btn-tab-google");
    googleBackBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            if (btnTabGoogle) btnTabGoogle.classList.add("active");
            if (btnTabEmail) btnTabEmail.classList.remove("active");
            if (btnTabPhone) btnTabPhone.classList.remove("active");
            formGoogleContainer.style.display = "block";
            formEmailContainer.style.display = "none";
            formPhoneContainer.style.display = "none";
        });
    });

    if (btnTabEmail) {
        btnTabEmail.addEventListener("click", () => {
            btnTabGoogle.classList.remove("active");
            btnTabEmail.classList.add("active");
            btnTabPhone.classList.remove("active");
            formGoogleContainer.style.display = "none";
            formEmailContainer.style.display = "block";
            formPhoneContainer.style.display = "none";
        });
    }

    if (btnTabPhone) {
        btnTabPhone.addEventListener("click", () => {
            btnTabGoogle.classList.remove("active");
            btnTabEmail.classList.remove("active");
            btnTabPhone.classList.add("active");
            formGoogleContainer.style.display = "none";
            formEmailContainer.style.display = "none";
            formPhoneContainer.style.display = "block";
        });
    }

    // Google Sign in click
    const btnGoogleLogin = document.getElementById("btn-google-login");
    if (btnGoogleLogin) {
        btnGoogleLogin.addEventListener("click", handleLocalSandboxGoogleLogin);
    }

    // Email form submit
    const btnEmailLogin = document.getElementById("btn-email-login");
    const btnEmailRegister = document.getElementById("btn-email-register");
    const emailInput = document.getElementById("input-email-address");

    if (btnEmailLogin) {
        btnEmailLogin.addEventListener("click", () => {
            const email = emailInput.value.trim() || "dad.caresync@gmail.com";
            handleLocalSandboxLogin(email);
        });
    }
    if (btnEmailRegister) {
        btnEmailRegister.addEventListener("click", () => {
            const email = emailInput.value.trim() || "dad.caresync@gmail.com";
            handleLocalSandboxLogin(email);
        });
    }

    // Phone form submit
    const btnPhoneLogin = document.getElementById("btn-phone-login");
    const btnPhoneRegister = document.getElementById("btn-phone-register");
    const phoneInput = document.getElementById("input-phone-number");

    if (btnPhoneLogin) {
        btnPhoneLogin.addEventListener("click", () => {
            const num = phoneInput.value.trim() || "9876543210";
            handleLocalSandboxLogin(`${num}@caresync.com`);
        });
    }
    if (btnPhoneRegister) {
        btnPhoneRegister.addEventListener("click", () => {
            const num = phoneInput.value.trim() || "9876543210";
            handleLocalSandboxLogin(`${num}@caresync.com`);
        });
    }

    // Settings Modal
    if (btnOpenSettings) {
        btnOpenSettings.addEventListener("click", () => {
            if (settingsModal) {
                settingsModal.style.display = "flex";
                settingsModal.setAttribute("aria-hidden", "false");
                renderDiagnosticsLogs();
            }
        });
    }
    if (btnSettingsClose) {
        btnSettingsClose.addEventListener("click", () => {
            settingsModal.style.display = "none";
            settingsModal.setAttribute("aria-hidden", "true");
        });
    }
    if (btnSettingsLogout) {
        btnSettingsLogout.addEventListener("click", handleLogOut);
    }

    // Role Setup Form (Onboarding)
    if (roleSetupForm) {
        roleSetupForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const name = document.getElementById("input-role-setup-name").value.trim() || "Ramesh Kumar";
            userProfile.name = name;
            localStorage.setItem(`profile_${currentUser.uid}`, JSON.stringify(userProfile));
            setupDashboard();
        });
    }

    // Bottom Navigation switching tabs click listeners
    const navToday = document.getElementById("nav-btn-today");
    const navMeds = document.getElementById("nav-btn-medicines");
    const navHealth = document.getElementById("nav-btn-health");
    const navFamily = document.getElementById("nav-btn-family");

    if (navToday) navToday.addEventListener("click", () => switchTab("today"));
    if (navMeds) navMeds.addEventListener("click", () => switchTab("medicines"));
    if (navHealth) navHealth.addEventListener("click", () => switchTab("health"));
    if (navFamily) navFamily.addEventListener("click", () => switchTab("family"));

    // Add Pill triggers
    const btnOpenAddModal = document.getElementById("btn-add-med-modal");
    if (btnOpenAddModal) {
        btnOpenAddModal.addEventListener("click", () => {
            editingMedId = null;
            addMedForm.reset();
            const header = document.querySelector("#panel-add-med h2");
            if (header) header.textContent = "➕ Add Medication";
            const btnSubmit = document.getElementById("btn-submit-add-med");
            if (btnSubmit) btnSubmit.textContent = "Add Pill";
            switchTab("add-med");
        });
    }

    if (btnCancelAddMed) {
        btnCancelAddMed.addEventListener("click", () => {
            addMedForm.reset();
            switchTab("medicines");
        });
    }

    // Add Medication form submit
    addMedForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("input-med-name").value.trim();
        const dose = document.getElementById("input-med-dose").value.trim();
        const time = document.getElementById("input-med-time").value;
        const customInstruction = document.getElementById("input-med-instruction").value.trim();
        const shape = document.getElementById("input-med-shape").value;
        const color = document.getElementById("input-med-color").value;
        const stock = parseInt(document.getElementById("input-med-stock").value || 30, 10);

        const periods = [];
        ["morning", "noon", "evening", "night"].forEach(p => {
            if (document.getElementById(`chk-period-${p}`).checked) {
                periods.push(p);
            }
        });

        if (periods.length === 0) {
            alert("Please select at least one schedule period.");
            return;
        }

        const guidelineTags = [];
        if (document.getElementById("tag-empty-stomach").checked) guidelineTags.push("Empty Stomach");
        if (document.getElementById("tag-after-food").checked) guidelineTags.push("After Meal");
        if (document.getElementById("tag-with-water").checked) guidelineTags.push("With Water");
        if (document.getElementById("tag-avoid-milk").checked) guidelineTags.push("Avoid Milk");

        if (editingMedId) {
            // Edit Mode
            medications = medications.map(m => {
                if (m.id === editingMedId) {
                    let fullInstructions = customInstruction || "";
                    if (guidelineTags.length > 0) {
                        const tagsStr = guidelineTags.join(", ");
                        fullInstructions = fullInstructions ? `${tagsStr}. ${fullInstructions}` : tagsStr;
                    }
                    if (!fullInstructions) fullInstructions = "Take as directed";

                    return {
                        ...m,
                        name: name,
                        dose: dose,
                        time: formatInputTime(time),
                        period: periods[0],
                        instruction: fullInstructions,
                        guidelineTags: guidelineTags,
                        shape: shape,
                        color: color,
                        stock: stock
                    };
                }
                return m;
            });
            saveSandboxData();
            renderAllViews();
            speakInstruction(`Saved changes for ${name}.`);
        } else {
            // Add Mode
            submitAddMedication(name, dose, time, periods, customInstruction, shape, color, guidelineTags, stock);
        }

        addMedForm.reset();
        switchTab("medicines");
    });

    // Mic recording vitals log
    if (btnVitalsMic) {
        btnVitalsMic.addEventListener("click", () => {
            if (btnVitalsMic.classList.contains("listening")) {
                stopVoiceRecognition();
            } else {
                startVoiceRecognition();
            }
        });
    }

    if (btnCloseVoiceModal) {
        btnCloseVoiceModal.addEventListener("click", stopVoiceRecognition);
    }

    // Pre-fills quick presets click handlers
    const presets = {
        "metformin": { name: "Metformin", dose: "1 Tablet (500mg)", shape: "oval", color: "blue", customInstruct: "Take after dinner", tags: ["After Meal", "With Water"], periods: ["morning", "night"] },
        "lisinopril": { name: "Lisinopril", dose: "1 Tablet (10mg)", shape: "round", color: "pink", customInstruct: "Take in the morning", tags: ["With Water"], periods: ["morning"] },
        "atorvastatin": { name: "Atorvastatin", dose: "1 Tablet (20mg)", shape: "round", color: "white", customInstruct: "Take at bedtime", tags: ["With Water"], periods: ["night"] },
        "synthroid": { name: "Synthroid", dose: "1 Tablet (50mcg)", shape: "oval", color: "blue", customInstruct: "Take on empty stomach", tags: ["Empty Stomach", "With Water"], periods: ["morning"] },
        "gabapentin": { name: "Gabapentin", dose: "1 Capsule (300mg)", shape: "capsule", color: "yellow", customInstruct: "Take before sleep", tags: ["With Water"], periods: ["night"] }
    };

    Object.keys(presets).forEach(key => {
        const btn = document.getElementById(`preset-${key}`);
        if (btn) {
            btn.addEventListener("click", () => {
                const data = presets[key];
                document.getElementById("input-med-name").value = data.name;
                document.getElementById("input-med-dose").value = data.dose;
                document.getElementById("input-med-instruction").value = data.customInstruct;
                document.getElementById("input-med-shape").value = data.shape;
                document.getElementById("input-med-color").value = data.color;

                ["morning", "noon", "evening", "night"].forEach(p => {
                    document.getElementById(`chk-period-${p}`).checked = data.periods.includes(p);
                });

                document.getElementById("tag-empty-stomach").checked = data.tags.includes("Empty Stomach");
                document.getElementById("tag-after-food").checked = data.tags.includes("After Meal");
                document.getElementById("tag-with-water").checked = data.tags.includes("With Water");
                document.getElementById("tag-avoid-milk").checked = data.tags.includes("Avoid Milk");

                speakInstruction(`Filled preset for ${data.name}`);
            });
        }
    });

    // Vitals log buttons in Health tab
    document.querySelectorAll(".log-vital-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const metric = btn.getAttribute("data-vital");
            let label = "";
            let unit = "";
            if (metric === "bloodPressure") { label = "Blood Pressure (systolic/diastolic)"; unit = " mmHg"; }
            else if (metric === "heartRate") { label = "Heart Rate"; unit = " bpm"; }
            else if (metric === "bloodGlucose") { label = "Blood Glucose"; unit = " mg/dL"; }
            else if (metric === "insulinDose") { label = "Insulin Dose"; unit = " Units"; }
            else if (metric === "weight") { label = "Weight"; unit = " kg"; }
            else if (metric === "waterIntake") { label = "Water Intake"; unit = " Liters"; }
            else if (metric === "activeMinutes") { label = "Active Minutes"; unit = " mins"; }

            const val = prompt(`Enter ${label} value:`);
            if (val !== null && val.trim() !== "") {
                vitalsStore[metric] = `${val.trim()}${unit}`;
                updateCloudVitals(`Logged ${label} as ${val.trim()}${unit}`);
                speakInstruction(`Logged ${label} as ${val.trim()}.`);
            }
        });
    });

    // Personalize Targets
    const btnOpenVitalsSettings = document.getElementById("btn-open-vitals-settings");
    if (btnOpenVitalsSettings) {
        btnOpenVitalsSettings.addEventListener("click", () => {
            if (vitalsSettingsModal) {
                document.getElementById("input-target-bp-sys").value = vitalsTargets.bpSystolicMax || 130;
                document.getElementById("input-target-bp-dia").value = vitalsTargets.bpDiastolicMax || 80;
                document.getElementById("input-target-pulse-min").value = vitalsTargets.heartRateMin || 60;
                document.getElementById("input-target-pulse-max").value = vitalsTargets.heartRateMax || 100;
                document.getElementById("input-target-glucose-min").value = vitalsTargets.bloodGlucoseMin || 70;
                document.getElementById("input-target-glucose-max").value = vitalsTargets.bloodGlucoseMax || 140;
                document.getElementById("input-target-weight").value = vitalsTargets.weightGoal || 75;
                document.getElementById("input-target-water").value = vitalsTargets.waterGoal || 2.0;
                document.getElementById("input-target-activity").value = vitalsTargets.activityGoal || 30;

                vitalsSettingsModal.style.display = "flex";
                vitalsSettingsModal.setAttribute("aria-hidden", "false");
            }
        });
    }

    if (btnCancelVitalsSettings) {
        btnCancelVitalsSettings.addEventListener("click", () => {
            vitalsSettingsModal.style.display = "none";
            vitalsSettingsModal.setAttribute("aria-hidden", "true");
        });
    }

    if (vitalsSettingsForm) {
        vitalsSettingsForm.addEventListener("submit", (e) => {
            e.preventDefault();
            vitalsTargets.bpSystolicMax = parseInt(document.getElementById("input-target-bp-sys").value, 10);
            vitalsTargets.bpDiastolicMax = parseInt(document.getElementById("input-target-bp-dia").value, 10);
            vitalsTargets.heartRateMin = parseInt(document.getElementById("input-target-pulse-min").value, 10);
            vitalsTargets.heartRateMax = parseInt(document.getElementById("input-target-pulse-max").value, 10);
            vitalsTargets.bloodGlucoseMin = parseInt(document.getElementById("input-target-glucose-min").value, 10);
            vitalsTargets.bloodGlucoseMax = parseInt(document.getElementById("input-target-glucose-max").value, 10);
            vitalsTargets.weightGoal = parseFloat(document.getElementById("input-target-weight").value);
            vitalsTargets.waterGoal = parseFloat(document.getElementById("input-target-water").value);
            vitalsTargets.activityGoal = parseInt(document.getElementById("input-target-activity").value, 10);

            updateCloudVitalsTargets();
            vitalsSettingsModal.style.display = "none";
            vitalsSettingsModal.setAttribute("aria-hidden", "true");
            speakInstruction("Vitals target limits saved successfully.");
        });
    }

    // Family Member Invitation Dialog
    const btnGenerateInvite = document.getElementById("btn-generate-invite");
    if (btnGenerateInvite) {
        btnGenerateInvite.addEventListener("click", () => {
            const randomCode = "CS-" + Math.random().toString(36).substring(2, 6).toUpperCase();
            const expiration = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

            localStorage.setItem(`caresync_active_invite_${currentUser.uid}`, JSON.stringify({
                code: randomCode,
                expires: expiration.getTime()
            }));

            const codeEl = document.getElementById("active-invite-code");
            if (codeEl) codeEl.textContent = randomCode;

            const expEl = document.getElementById("invite-expiration-text");
            if (expEl) {
                expEl.textContent = `Valid until ${expiration.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} tomorrow`;
                expEl.style.display = "block";
            }
            speakInstruction(`Generated active invitation code: ${randomCode}`);
            logToDiagnostics(`Generated secure invite code ${randomCode}`);
        });
    }

    const formEnterInvite = document.getElementById("form-enter-invite");
    if (formEnterInvite) {
        formEnterInvite.addEventListener("submit", (e) => {
            e.preventDefault();
            const codeVal = document.getElementById("input-invite-code").value.trim().toUpperCase();
            if (!codeVal.startsWith("CS-") || codeVal.length !== 7) {
                alert("Invalid invite code format. Code must be in the format CS-XXXX (e.g. CS-9A4B).");
                return;
            }

            // Simulate database look up - success!
            // Pop open the family member modal to finalize connection details (Name / Relationship)
            if (familyMemberModal) {
                familyMemberModal.style.display = "flex";
                familyMemberModal.setAttribute("aria-hidden", "false");
                document.getElementById("input-family-name").value = "";
                // Save the code temporarily on form attributes
                familyMemberForm.setAttribute("data-invite-code", codeVal);
            }
        });
    }

    if (btnCancelFamilyMember) {
        btnCancelFamilyMember.addEventListener("click", () => {
            familyMemberModal.style.display = "none";
            familyMemberModal.setAttribute("aria-hidden", "true");
            familyMemberForm.reset();
        });
    }

    if (familyMemberForm) {
        familyMemberForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const name = document.getElementById("input-family-name").value.trim();
            const role = document.getElementById("select-family-role").value;
            const inviteCode = familyMemberForm.getAttribute("data-invite-code") || "CS-SANDBOX";

            const newLink = {
                id: "node-" + Date.now(),
                name: name,
                role: role,
                permission: "manage",
                status: "accepted", // Automatically linked on successful code entry
                shareStatus: true,
                inviteCode: inviteCode
            };

            familyNetwork.push(newLink);
            saveSandboxData();
            renderAllViews();

            familyMemberModal.style.display = "none";
            familyMemberModal.setAttribute("aria-hidden", "true");
            familyMemberForm.reset();
            document.getElementById("input-invite-code").value = "";
            speakInstruction(`Successfully connected to ${name}`);
            logToDiagnostics(`Connected to member ${name} via code ${inviteCode}`);
            // Refresh switcher UI
            updateSwitcherUI();
        });
    }

    // Caregiver peek nudge remind
    const btnCgRemind = document.getElementById("btn-caregiver-peek-remind");
    if (btnCgRemind) {
        btnCgRemind.addEventListener("click", () => {
            speakInstruction("Medication nudge reminder sent to Caregiver. They will receive a vibration alert.");
            alert("Vibration nudge sent to caregiver.");
        });
    }

    // Camera Scan Bottle Mock
    if (btnScanPrescription) {
        btnScanPrescription.addEventListener("click", () => {
            addMedModal.style.display = "none";
            scannerOverlay.style.display = "flex";
            scannerOverlay.removeAttribute("aria-hidden");
            speakInstruction("Initiating camera scanner. Please hold prescription steady.");

            setTimeout(() => {
                scannerOverlay.style.display = "none";
                scannerOverlay.setAttribute("aria-hidden", "true");
                addMedModal.style.display = "flex";

                // Pre-fill Metformin preset details
                document.getElementById("input-med-name").value = "Metformin";
                document.getElementById("input-med-dose").value = "1 Tablet (500mg)";
                document.getElementById("input-med-instruction").value = "Take after breakfast";
                document.getElementById("input-med-shape").value = "oval";
                document.getElementById("input-med-color").value = "blue";
                document.getElementById("chk-period-morning").checked = true;

                speakInstruction("Bottle successfully scanned. Pre-filled Metformin details.");
            }, 3000);
        });
    }

    if (btnCloseScannerModal) {
        btnCloseScannerModal.addEventListener("click", () => {
            scannerOverlay.style.display = "none";
            scannerOverlay.setAttribute("aria-hidden", "true");
            addMedModal.style.display = "flex";
        });
    }

    // Reset Demo Data Button
    const btnResetDemo = document.getElementById("btn-reset-demo-data");
    if (btnResetDemo) {
        btnResetDemo.addEventListener("click", () => {
            localStorage.removeItem(`caresync_${activeCabinetId}_family`);
            if (currentUser) {
                localStorage.removeItem(`caresync_${currentUser.uid}_family`);
            }
            location.reload();
        });
    }
}

function startVoiceRecognition() {
    if (!recognition) {
        alert("Speech recognition is not supported in this browser.");
        return;
    }
    btnVitalsMic.classList.add("listening");
    voiceOverlay.style.display = "flex";
    voiceOverlay.removeAttribute("aria-hidden");
    voiceOverlayTranscript.textContent = "Listening...";
    speakInstruction("Voice logging active. Speak your vital measurements.");

    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        voiceOverlayTranscript.textContent = `"${text}"`;
        setTimeout(() => {
            parseVoiceCommand(text);
            stopVoiceRecognition();
        }, 1500);
    };

    recognition.onerror = (e) => {
        console.error("Speech error:", e.error);
        stopVoiceRecognition();
    };

    recognition.onend = () => {
        if (btnVitalsMic.classList.contains("listening")) {
            recognition.start();
        }
    };

    recognition.start();
}

function stopVoiceRecognition() {
    if (recognition) {
        recognition.stop();
    }
    btnVitalsMic.classList.remove("listening");
    voiceOverlay.style.display = "none";
    voiceOverlay.setAttribute("aria-hidden", "true");
}

// 12. Main Init loader
function init() {
    // Check local session
    const savedUser = localStorage.getItem("caresync_sandbox_user");
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        handleUserLoginResolved();
    } else {
        loginScreen.style.display = "flex";
        mainAppDashboard.style.display = "none";
    }

    setupEventListeners();
}

window.addEventListener("DOMContentLoaded", init);
