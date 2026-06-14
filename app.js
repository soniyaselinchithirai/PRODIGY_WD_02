/* ==========================================================================
   TimeFlow - Core JavaScript Stopwatch & Dashboard Logic
   ========================================================================== */

// DOM Elements - Timer displays
const hoursEl = document.getElementById('hours');
const minutesEl = document.getElementById('minutes');
const secondsEl = document.getElementById('seconds');
const centisecondsEl = document.getElementById('centiseconds');
const displayEl = document.getElementById('display');
const timerStatusEl = document.getElementById('timerStatus');

// DOM Elements - Circular progress ring SVG
const activeRingEl = document.getElementById('activeRing');
const progressDotEl = document.getElementById('progressDot');

// DOM Elements - Primary timer controls
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const lapBtn = document.getElementById('lapBtn');

// DOM Elements - Lap list details
const lapListEl = document.getElementById('lapList');
const lapPlaceholderEl = document.getElementById('lapPlaceholder');
const lapCountBadgeEl = document.getElementById('lapCountBadge');

// DOM Elements - Performance widgets
const statRecordEl = document.getElementById('statRecord');

// DOM Elements - Quotes panel
const quoteTextEl = document.getElementById('quoteText');
const quoteAuthorEl = document.getElementById('quoteAuthor');
const shuffleQuoteBtn = document.getElementById('shuffleQuoteBtn');

// DOM Elements - Header controllers
const soundToggleBtn = document.getElementById('soundToggle');

// Application State
let isRunning = false;
let startTime = 0;
let elapsedTime = 0;
let animationFrameId = null;

let laps = [];
let lastLapTime = 0;
let allTimeRecord = null;
let glowTimeoutId = null;

// Sound Synthesis State
let isMuted = localStorage.getItem('timeflow_muted') === 'true';
let audioCtx = null;

// Motivational Quotes Database
const quotes = [
    { text: "Your only limit is you. Push past your boundaries today.", author: "Unknown" },
    { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
    { text: "Every second counts. Make them work in your favor.", author: "Unknown" },
    { text: "The clock is ticking. Are you becoming who you want to be?", author: "Greg Plitt" },
    { text: "Run when you can, walk if you must, crawl if you must; just never give up.", author: "Dean Karnazes" },
    { text: "Consistency is what transforms average effort into excellence.", author: "Unknown" },
    { text: "Don't count the days, make the days count in your journey.", author: "Muhammad Ali" },
    { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
    { text: "The only bad workout is the one that didn't happen.", author: "Unknown" },
    { text: "Great things are done by a series of small things brought together.", author: "Vincent Van Gogh" },
    { text: "Success is not overnight. It is when every day you get a little better.", author: "Dwayne Johnson" },
    { text: "Believe you can and you are already halfway there.", author: "Theodore Roosevelt" }
];

/* ==========================================================================
   Helper Functions
   ========================================================================== */

/**
 * Formats time in milliseconds to an object containing padded HH, MM, SS, CS strings.
 * @param {number} totalMs - Time in milliseconds
 * @returns {object} Formatted time components
 */
function formatTime(totalMs) {
    if (totalMs < 0) totalMs = 0;

    const hours = Math.floor(totalMs / 3600000);
    const minutes = Math.floor((totalMs % 3600000) / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const centiseconds = Math.floor((totalMs % 1000) / 10);

    return {
        hours: String(hours).padStart(2, '0'),
        minutes: String(minutes).padStart(2, '0'),
        seconds: String(seconds).padStart(2, '0'),
        centiseconds: String(centiseconds).padStart(2, '0')
    };
}

/**
 * Updates the stopwatch display elements.
 * @param {number} totalMs - Time in milliseconds
 */
function updateDisplay(totalMs) {
    const time = formatTime(totalMs);
    hoursEl.textContent = time.hours;
    minutesEl.textContent = time.minutes;
    secondsEl.textContent = time.seconds;
    centisecondsEl.textContent = time.centiseconds;
}

/**
 * Updates the SVG circular progress ring and trailing tip dot.
 * @param {number} totalMs - Current elapsed milliseconds
 */
function updateProgressRing(totalMs) {
    const circumference = 848.23; // 2 * PI * r = 2 * PI * 135
    const progressPercent = (totalMs % 60000) / 60000; // Smooth mechanical sweep loops every 60s

    // Adjust active path ring fill
    const offset = circumference - (progressPercent * circumference);
    activeRingEl.style.strokeDashoffset = offset;

    // Adjust position of leading active dot
    const angle = progressPercent * 2 * Math.PI - Math.PI / 2; // Offset by 90deg to start at 12 o'clock
    const cx = 150 + 135 * Math.cos(angle);
    const cy = 150 + 135 * Math.sin(angle);

    progressDotEl.setAttribute('cx', cx.toFixed(2));
    progressDotEl.setAttribute('cy', cy.toFixed(2));
}

/**
 * High-performance animation frame ticking loop.
 */
function tick() {
    const now = performance.now();
    const totalMs = now - startTime + elapsedTime;
    updateDisplay(totalMs);
    updateProgressRing(totalMs);
    animationFrameId = requestAnimationFrame(tick);
}

/* ==========================================================================
   Sound Synthesis Utilities (Web Audio API)
   ========================================================================== */

/**
 * Initializes the audio context on first user interaction.
 */
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

/**
 * Synthesizes click/beep sounds natively using oscillators.
 * @param {string} type - Tone category ('start', 'pause', 'lap', 'reset', 'click')
 */
function playClickSound(type = 'click') {
    if (isMuted) return;

    try {
        initAudio();
        if (!audioCtx) return;

        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === 'start') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'pause') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'lap') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1000, now);
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'reset') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(350, now);
            osc.frequency.exponentialRampToValueAtTime(180, now + 0.12);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.start(now);
            osc.stop(now + 0.12);
        } else if (type === 'achievement') {
            // A cheerful chime melody (C5 -> E5 -> G5 -> C6)
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, idx) => {
                const noteTime = now + idx * 0.08;
                const noteOsc = audioCtx.createOscillator();
                const noteGain = audioCtx.createGain();

                noteOsc.type = 'sine';
                noteOsc.frequency.setValueAtTime(freq, noteTime);
                noteGain.gain.setValueAtTime(0.04, noteTime);
                noteGain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.3);

                noteOsc.connect(noteGain);
                noteGain.connect(audioCtx.destination);

                noteOsc.start(noteTime);
                noteOsc.stop(noteTime + 0.3);
            });
            return;
        } else { // Standard click (theme buttons, quotes)
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1250, now);
            gain.gain.setValueAtTime(0.03, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
            osc.start(now);
            osc.stop(now + 0.04);
        }
    } catch (e) {
        console.warn('Audio synthesis failed to initialize:', e);
    }
}

/* ==========================================================================
   Button Interaction Effects
   ========================================================================== */

/**
 * Creates dynamic glowing ripple elements and sweeps overlay gradients on buttons.
 * @param {Event} e - Button click event
 */
function triggerButtonFeedback(e) {
    const btn = e.currentTarget;
    if (!btn) return;

    // Coordinate-based ripple calculations
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;

    let x, y;
    if (e.clientX !== undefined && e.clientX !== 0) {
        x = e.clientX - rect.left - size / 2;
        y = e.clientY - rect.top - size / 2;
    } else { // Keyboard shortcut trigger coordinates (center of button)
        x = rect.width / 2 - size / 2;
        y = rect.height / 2 - size / 2;
    }

    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    // Clear old ripple traces
    const oldRipples = btn.querySelectorAll('.btn-ripple');
    oldRipples.forEach(r => r.remove());

    btn.appendChild(ripple);

    // Apply press scaling and visual sweep
    btn.classList.add('btn-active-press');
    btn.classList.add('btn-color-sweep');

    setTimeout(() => {
        ripple.remove();
    }, 600);

    setTimeout(() => {
        btn.classList.remove('btn-active-press');
        btn.classList.remove('btn-color-sweep');
    }, 450);
}

/* ==========================================================================
   Stopwatch Operations Handlers
   ========================================================================== */

/**
 * Starts the stopwatch running state.
 */
function startTimer() {
    if (isRunning) return;

    isRunning = true;
    startTime = performance.now();

    // Start ticks
    animationFrameId = requestAnimationFrame(tick);

    // Update displays & buttons states
    startBtn.classList.add('hidden');
    pauseBtn.classList.remove('hidden');
    resetBtn.disabled = false;
    lapBtn.disabled = false;

    // Update statuses
    timerStatusEl.textContent = 'RUNNING';
    timerStatusEl.className = 'timer-status running';
    displayEl.classList.add('running');
    displayEl.classList.remove('paused');

    // Cycle quote on start for dynamic interaction
    showRandomQuote();
}

/**
 * Pauses the stopwatch running state.
 */
function pauseTimer() {
    if (!isRunning) return;

    isRunning = false;
    cancelAnimationFrame(animationFrameId);

    // Accumulate total exact progress
    elapsedTime += performance.now() - startTime;

    // Swap control buttons
    pauseBtn.classList.add('hidden');
    startBtn.classList.remove('hidden');
    lapBtn.disabled = true;

    // Update statuses
    timerStatusEl.textContent = 'PAUSED';
    timerStatusEl.className = 'timer-status paused';
    displayEl.classList.remove('running');
    displayEl.classList.add('paused');
}

/**
 * Resets stopwatch to zero state.
 */
function resetTimer() {
    isRunning = false;
    cancelAnimationFrame(animationFrameId);

    // Reset variables
    startTime = 0;
    elapsedTime = 0;
    lastLapTime = 0;
    laps = [];

    // Clear displays
    updateDisplay(0);
    updateProgressRing(0);

    // Revert controls
    pauseBtn.classList.add('hidden');
    startBtn.classList.remove('hidden');
    resetBtn.disabled = true;
    lapBtn.disabled = true;

    // Reset status badges
    timerStatusEl.textContent = 'IDLE';
    timerStatusEl.className = 'timer-status';
    displayEl.classList.remove('running');
    displayEl.classList.remove('paused');

    // Reset log and performance statistics UI
    clearLapsList();
    updateLapStats();
}

/**
 * Records the lap interval splits and updates dashboard metrics.
 */
function recordLap() {
    const currentTotalTime = isRunning ? (performance.now() - startTime + elapsedTime) : elapsedTime;
    const lapInterval = currentTotalTime - lastLapTime;

    const lapId = laps.length + 1;
    const newLap = {
        id: lapId,
        intervalTime: lapInterval,
        totalTime: currentTotalTime
    };

    laps.push(newLap);
    lastLapTime = currentTotalTime;

    // Append item
    renderLapItem(newLap);

    // Re-calculate fastest/slowest colors
    updateLapHighlights();

    // Update performance statistics panel
    updateLapStats();

    // Toggle placeholders and logs badge count
    if (laps.length > 0) {
        lapPlaceholderEl.classList.add('hidden');
        lapCountBadgeEl.textContent = `${laps.length} ${laps.length === 1 ? 'Lap' : 'Laps'}`;
        lapCountBadgeEl.classList.remove('hidden');
    }

    // Check milestones and unlock badges
    checkMilestones(lapInterval, laps.length);

    // Refresh inspiration quotes on lap trigger
    showRandomQuote();
}

/* ==========================================================================
   UI Dashboard Elements Update Logic
   ========================================================================== */

/**
 * Helper to format a millisecond duration into short readable stopwatch duration (MM:SS.CS).
 * @param {number} totalMs 
 */
function formatLapTime(totalMs) {
    const time = formatTime(totalMs);
    if (parseInt(time.hours) > 0) {
        return `${time.hours}:${time.minutes}:${time.seconds}.${time.centiseconds}`;
    }
    return `${time.minutes}:${time.seconds}.${time.centiseconds}`;
}

/**
 * Creates and inserts a lap item element. Prepend to show newest at the top.
 * @param {object} lap - Lap object
 */
function renderLapItem(lap) {
    const li = document.createElement('li');
    li.className = 'lap-item';
    li.dataset.lapId = lap.id;
    li.id = `lap-item-${lap.id}`;

    const formattedInterval = formatLapTime(lap.intervalTime);
    const formattedTotal = formatLapTime(lap.totalTime);

    li.innerHTML = `
        <div class="lap-left">
            <span class="lap-number">Lap ${String(lap.id).padStart(2, '0')}</span>
            <span class="lap-diff">+${formattedInterval}</span>
        </div>
        <div class="lap-right">${formattedTotal}</div>
    `;

    lapListEl.insertBefore(li, lapListEl.firstChild);
}

/**
 * Highlights extreme lap items (fastest, slowest) in color.
 */
function updateLapHighlights() {
    const allItems = lapListEl.querySelectorAll('.lap-item');
    allItems.forEach(item => {
        item.classList.remove('fastest', 'slowest');
    });

    if (laps.length < 2) return;

    let fastestLap = laps[0];
    let slowestLap = laps[0];

    for (let i = 1; i < laps.length; i++) {
        if (laps[i].intervalTime < fastestLap.intervalTime) {
            fastestLap = laps[i];
        }
        if (laps[i].intervalTime > slowestLap.intervalTime) {
            slowestLap = laps[i];
        }
    }

    if (fastestLap.intervalTime !== slowestLap.intervalTime) {
        const fastestEl = document.getElementById(`lap-item-${fastestLap.id}`);
        const slowestEl = document.getElementById(`lap-item-${slowestLap.id}`);

        if (fastestEl) fastestEl.classList.add('fastest');
        if (slowestEl) slowestEl.classList.add('slowest');
    }
}

/**
 * Computes live session diagnostics: average, max, and min lap splits.
 */
function updateLapStats() {
    if (laps.length === 0) {
        return;
    }

    let fastest = laps[0];

    for (let i = 1; i < laps.length; i++) {
        if (laps[i].intervalTime < fastest.intervalTime) {
            fastest = laps[i];
        }
    }

    // Check if fastest lap broke all-time highscore record
    checkAndSaveBestRecord(fastest.intervalTime);
}

/**
 * Computes and stores best lap record persisted inside Local Storage.
 * @param {number} sessionFastestTime 
 */
function checkAndSaveBestRecord(sessionFastestTime) {
    if (!allTimeRecord || sessionFastestTime < allTimeRecord) {
        allTimeRecord = sessionFastestTime;
        localStorage.setItem('timeflow_best_lap', allTimeRecord);
        statRecordEl.textContent = formatLapTime(allTimeRecord);

        // Trigger personal best achievement popup and glow
        triggerPersonalBestAchievement(allTimeRecord);

        // Visual cue alert animation on best record badge
        const bestContainer = document.querySelector('.best-record-container');
        if (bestContainer) {
            bestContainer.classList.add('btn-active-press');
            setTimeout(() => {
                bestContainer.classList.remove('btn-active-press');
            }, 300);
        }
    }
}

/**
 * Triggers the Personal Best achievement effects: floating popup and gold pulse glow.
 * @param {number} recordTime - The new best lap time in milliseconds
 */
function triggerPersonalBestAchievement(recordTime) {
    const stopwatchCardEl = document.querySelector('.stopwatch-card');

    // 1. Gold glow pulse effect around the stopwatch card (3 seconds)
    if (stopwatchCardEl) {
        stopwatchCardEl.classList.add('gold-glow');
        if (glowTimeoutId) {
            clearTimeout(glowTimeoutId);
        }
        glowTimeoutId = setTimeout(() => {
            stopwatchCardEl.classList.remove('gold-glow');
            glowTimeoutId = null;
        }, 3000);
    }

    // 2. Play achievement sound
    playClickSound('achievement');

    // 3. Trigger canvas confetti celebration
    triggerConfetti();

    // 4. Gold progress ring for 3 seconds
    const ringEl = document.querySelector('.progress-ring');
    if (ringEl) {
        ringEl.classList.add('gold-ring');
        setTimeout(() => {
            ringEl.classList.remove('gold-ring');
        }, 3000);
    }

    // 5. Floating popup with motivational message
    const existingPopups = document.querySelectorAll('.achievement-popup');
    existingPopups.forEach(popup => popup.remove());

    const popup = document.createElement('div');
    popup.className = 'achievement-popup';

    const titleEl = document.createElement('span');
    titleEl.className = 'achievement-title';
    titleEl.innerHTML = '🏆 New Personal Best!';

    const timeEl = document.createElement('span');
    timeEl.className = 'achievement-time';
    timeEl.textContent = formatLapTime(recordTime);

    const msgEl = document.createElement('span');
    msgEl.className = 'achievement-msg';
    const successMessages = [
        "Unstoppable velocity!",
        "Pushed to the limit!",
        "Exceptional performance!",
        "Pure concentration!",
        "New level unlocked!"
    ];
    msgEl.textContent = successMessages[Math.floor(Math.random() * successMessages.length)];

    popup.appendChild(titleEl);
    popup.appendChild(timeEl);
    popup.appendChild(msgEl);

    if (stopwatchCardEl) {
        stopwatchCardEl.appendChild(popup);
    }

    // Auto-remove after displaying
    setTimeout(() => {
        popup.classList.add('fade-out');
        setTimeout(() => {
            popup.remove();
        }, 400);
    }, 3000);

    // 6. Unlock the record-breaker milestone badge
    unlockBadge('record-breaker');
}

/**
 * Pulls record highscore from storage.
 */
function loadBestRecord() {
    const savedRecord = localStorage.getItem('timeflow_best_lap');
    if (savedRecord) {
        allTimeRecord = parseInt(savedRecord);
        statRecordEl.textContent = formatLapTime(allTimeRecord);
    } else {
        statRecordEl.textContent = '--:--.--';
    }
}

/**
 * Wipes out the lap history checklist view.
 */
function clearLapsList() {
    lapListEl.innerHTML = '';
    lapPlaceholderEl.classList.remove('hidden');
    lapCountBadgeEl.classList.add('hidden');
}

/* ==========================================================================
   Motivational Quotes Engine
   ========================================================================== */

/**
 * Fades and pulls random quote inspiration.
 */
function showRandomQuote() {
    if (quotes.length === 0) return;

    quoteTextEl.classList.add('quote-fade');
    quoteAuthorEl.classList.add('quote-fade');

    setTimeout(() => {
        const randomIndex = Math.floor(Math.random() * quotes.length);
        const quote = quotes[randomIndex];
        quoteTextEl.textContent = `"${quote.text}"`;
        quoteAuthorEl.textContent = `— ${quote.author}`;

        quoteTextEl.classList.remove('quote-fade');
        quoteAuthorEl.classList.remove('quote-fade');
    }, 200);
}

/* ==========================================================================
   Themes Configuration
   ========================================================================== */

const themesList = [
    'indigo-violet',
    'bubblegum-pastel',
    'sage-olive',
    'teal-mist',
    'peach-sand',
    'lavender-dusk',
    'twilight-rose',
    'aurora-dream',
    'periwinkle-blossom',
    'forest-stone'
];
let currentThemeIndex = 0;
let themeRotationInterval = null;

/**
 * Initial theme state setup. Starts automatic rotation.
 */
function initTheme() {
    const savedTheme = localStorage.getItem('timeflow_theme') || 'indigo-violet';
    let index = themesList.indexOf(savedTheme);
    if (index === -1) index = 0;
    currentThemeIndex = index;
    applyTheme(themesList[currentThemeIndex]);

    // Start automatic interval of 4 seconds
    startThemeRotation();
}

/**
 * Maps theme body hooks and sets class list.
 * @param {string} themeName - Theme class keyword
 */
function applyTheme(themeName) {
    document.body.className = '';
    document.body.classList.add(`theme-${themeName}`);
    localStorage.setItem('timeflow_theme', themeName);
}

/**
 * Cycles automatically through themes list.
 */
function rotateTheme() {
    currentThemeIndex = (currentThemeIndex + 1) % themesList.length;
    applyTheme(themesList[currentThemeIndex]);
}

/**
 * Begins interval rotation.
 */
function startThemeRotation() {
    if (themeRotationInterval) clearInterval(themeRotationInterval);
    themeRotationInterval = setInterval(rotateTheme, 4000); // Transitions every 4 seconds
}

/* ==========================================================================
   Mute controls
   ========================================================================== */

/**
 * Sound level buttons setups.
 */
function initSoundUI() {
    if (isMuted) {
        soundToggleBtn.classList.add('muted');
        soundToggleBtn.title = "Unmute Click Sound";
    } else {
        soundToggleBtn.classList.remove('muted');
        soundToggleBtn.title = "Mute Click Sound";
    }
}

soundToggleBtn.addEventListener('click', (e) => {
    isMuted = !isMuted;
    localStorage.setItem('timeflow_muted', isMuted);
    initSoundUI();
});

/* ==========================================================================
   Milestones & Badges Engine (Local Storage persistent)
   ========================================================================== */

let unlockedBadges = JSON.parse(localStorage.getItem('timeflow_badges')) || [];

/**
 * Checks recorded values and unlocks milestones.
 * @param {number} lapInterval - Lap split time in ms
 * @param {number} lapsCount - Number of recorded laps
 */
function checkMilestones(lapInterval, lapsCount) {
    if (lapsCount >= 1) {
        unlockBadge('first-lap');
    }
    if (lapInterval < 10000) { // under 10 seconds
        unlockBadge('speed-demon');
    }
    if (lapsCount >= 5) {
        unlockBadge('consistent');
    }
}

/**
 * Unlocks a specific milestone badge and launches toast notification.
 * @param {string} badgeId 
 */
function unlockBadge(badgeId) {
    if (!unlockedBadges.includes(badgeId)) {
        unlockedBadges.push(badgeId);
        localStorage.setItem('timeflow_badges', JSON.stringify(unlockedBadges));
        renderBadges();

        // Celebratory triggers
        triggerConfetti();
        playClickSound('achievement');
        showBadgeUnlockToast(badgeId);
    }
}

/**
 * Updates CSS classes to visually reveal unlocked badges.
 */
function renderBadges() {
    const badgesList = ['first-lap', 'record-breaker', 'speed-demon', 'consistent'];
    badgesList.forEach(id => {
        const el = document.getElementById(`badge-${id}`);
        if (el) {
            if (unlockedBadges.includes(id)) {
                el.classList.remove('locked');
                el.classList.add('unlocked');
            } else {
                el.classList.add('locked');
                el.classList.remove('unlocked');
            }
        }
    });
}

/**
 * Displays floating badge toast notification.
 * @param {string} badgeId 
 */
function showBadgeUnlockToast(badgeId) {
    const badgeNames = {
        'first-lap': '⏱️ First Step (First Lap Logged)',
        'record-breaker': '🏆 Record Breaker (New Personal Best)',
        'speed-demon': '⚡ Speed Demon (Lap under 10s)',
        'consistent': '🔄 Pace Keeper (Log 5 Laps)'
    };

    const toast = document.createElement('div');
    toast.className = 'badge-toast';
    toast.innerHTML = `
        <div class="toast-title">🎖️ Badge Unlocked!</div>
        <div class="toast-name">${badgeNames[badgeId]}</div>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

/**
 * Custom lightweight canvas-based confetti particles system.
 */
function triggerConfetti() {
    let canvas = document.getElementById('confettiCanvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.id = 'confettiCanvas';
        canvas.style.position = 'fixed';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '9999';
        document.body.appendChild(canvas);
    }
    const ctx = canvas.getContext('2d');

    // Scale for high DPI
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);

    const colors = ['#8E7DBE', '#84A98C', '#D8A7B1', '#F28482', '#E9C46A', '#5F9EA0'];
    const confettiCount = 120;
    const pieces = [];

    for (let i = 0; i < confettiCount; i++) {
        pieces.push({
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight - window.innerHeight,
            size: Math.random() * 8 + 6,
            color: colors[Math.floor(Math.random() * colors.length)],
            speedX: Math.random() * 4 - 2,
            speedY: Math.random() * 3 + 4,
            rotation: Math.random() * 360,
            rotationSpeed: Math.random() * 4 - 2
        });
    }

    let animationFrame;
    function updateConfetti() {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        let active = false;

        pieces.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.rotation += p.rotationSpeed;

            if (p.y < window.innerHeight) {
                active = true;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation * Math.PI / 180);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                ctx.restore();
            }
        });

        if (active) {
            animationFrame = requestAnimationFrame(updateConfetti);
        } else {
            canvas.remove();
        }
    }

    updateConfetti();
}

/* ==========================================================================
   Global Event Handlers & Init Hook
   ========================================================================== */

// Stopwatch individual controls hooks
startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);
lapBtn.addEventListener('click', recordLap);

// Quotes shuffle buttons
shuffleQuoteBtn.addEventListener('click', showRandomQuote);

// Theme buttons event bindings removed as theme switcher is automated

// Setup click animation and synthesizer sounds mapping for ALL buttons
const allInteractables = document.querySelectorAll('button');
allInteractables.forEach(btn => {
    btn.addEventListener('click', (e) => {
        triggerButtonFeedback(e);

        // Select custom tone frequency pitches
        if (btn.id === 'startBtn') {
            playClickSound('start');
        } else if (btn.id === 'pauseBtn') {
            playClickSound('pause');
        } else if (btn.id === 'resetBtn') {
            playClickSound('reset');
        } else if (btn.id === 'lapBtn') {
            playClickSound('lap');
        } else {
            playClickSound('click');
        }
    });
});

// Support key shortcuts
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.code) {
        case 'Space':
            e.preventDefault();
            if (isRunning) {
                // Synthesize click feedbacks
                playClickSound('pause');
                pauseTimer();
            } else {
                playClickSound('start');
                startTimer();
            }
            break;
        case 'KeyL':
            if (isRunning) {
                playClickSound('lap');
                recordLap();
            }
            break;
        case 'KeyR':
            if (!resetBtn.disabled) {
                playClickSound('reset');
                resetTimer();
            }
            break;
    }
});

// App Startup Initializations
initTheme();
initSoundUI();
loadBestRecord();
showRandomQuote();
renderBadges();
updateProgressRing(0);
