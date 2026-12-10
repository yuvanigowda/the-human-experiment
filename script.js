// THE HUMAN EXPERIMENT
// Interactive Psychology Lab

const experiments = [
    {
        title: "The Colour Trap",
        category: "ATTENTION TEST",
        description: "Your brain reads words automatically. Can you ignore the word and identify its actual colour?",
        type: "colour"
    },
    {
        title: "Memory Overload",
        category: "MEMORY TEST",
        description: "Remember the sequence of numbers shown to you. Let's see how far your memory can go.",
        type: "memory"
    },
    {
        title: "Reflex Lab",
        category: "REACTION TEST",
        description: "Wait for the screen to turn green. Click as quickly as possible. Don't jump the gun!",
        type: "reflex"
    },
    {
        title: "Reality Glitch",
        category: "PERCEPTION TEST",
        description: "Look closely at these visual illusions. Your eyes and brain don't always agree.",
        type: "reality"
    },
    {
        title: "The Decision Room",
        category: "DECISION TEST",
        description: "Make a series of difficult choices and explore the reasoning behind your decisions.",
        type: "decision"
    },
    {
        title: "Mind Games",
        category: "COGNITIVE TEST",
        description: "Challenge your assumptions with a collection of unexpected brain teasers.",
        type: "games"
    }
];

const cards = document.querySelectorAll(".experiment-card");
const $ = id => document.getElementById(id);
const clamp = n => Math.max(0, Math.min(100, Math.round(n)));
const STORE = "humanExperiment.v1";
let results = {};
try { results = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) {}
if (!results._id) results._id = String(Math.floor(1000 + Math.random() * 9000));
let earlyClicks = 0;
function persist() { try { localStorage.setItem(STORE, JSON.stringify(results)); } catch (e) {} }

// Each experiment feeds one axis of the mind profile (0-100)
const AXES = {
    colour: { name: "Focus",
        calc: d => clamp(d.score / 8 * 60 + clamp(100 - (d.avg - 600) / 20) * 0.4),
        line: d => `${d.score}/8 correct, ${d.avg} ms per answer. ` + (d.score >= 7 ? "You filtered out the misleading word: strong selective attention." : d.score >= 4 ? "The word pulled at your attention, but you held your ground most of the time." : "The word hijacked your attention. That is the Stroop effect, and it happens to almost everyone.") },
    memory: { name: "Memory",
        calc: d => clamp((d.span - 2) / 7 * 100),
        line: d => `You held a ${d.span}-digit sequence. ` + (d.span >= 7 ? "That is at or above the typical 7 ± 2 span of working memory." : d.span >= 5 ? "Right inside the typical 7 ± 2 span of human working memory." : "A little under the typical span. Stress and distraction shrink it too.") },
    reflex: { name: "Reflex",
        calc: d => clamp(100 - (d.ms - 180) / 3.2),
        line: d => `${d.ms} ms` + (d.early ? ` after ${d.early} false start${d.early > 1 ? "s" : ""}` : "") + ". " + (d.ms < 250 ? "Very fast reactions." : d.ms < 350 ? "Quick. A typical human reaction is around 250 ms." : "Steady rather than snappy. You may trade speed for caution.") },
    reality: { name: "Scepticism",
        calc: d => d.pick === "equal" ? 100 : 30,
        line: d => d.pick === "equal" ? "You doubted your own eyes, and you were right. You question what you see." : "Your eyes won the argument. Both lines are identical, and your brain trusted the picture." },
    decision: { name: "Empathy",
        calc: d => Math.round(d.other / 3 * 100),
        line: d => `You put other people first in ${d.other} of 3 scenarios. ` + (d.other >= 2 ? "Your choices lean towards people." : d.other === 1 ? "You balance other people and your own goals." : "You lean on your own judgement over other people's input.") },
    games: { name: "Logic",
        calc: d => Math.round(d.right / 3 * 100),
        line: d => `${d.right}/3 solved. ` + (d.right === 3 ? "You overrode your gut and reasoned it through." : d.right >= 1 ? "A mix of gut feeling and analysis." : "Your intuition answered first. These puzzles are built to exploit exactly that.") }
};
const ADJ = { Focus: "LASER-FOCUSED", Memory: "PHOTOGRAPHIC", Reflex: "LIGHTNING", Scepticism: "DOUBTING", Empathy: "WARM-HEARTED", Logic: "CALCULATING" };
const NOUN = { Focus: "OBSERVER", Memory: "ARCHIVIST", Reflex: "SPRINTER", Scepticism: "DETECTIVE", Empathy: "CONNECTOR", Logic: "STRATEGIST" };
const STR = { Focus: "You block out noise and stay locked on what matters.", Memory: "Your working memory holds a lot at once.", Reflex: "You react before most people notice the signal.", Scepticism: "You question what you see before accepting it.", Empathy: "You instinctively factor other people into your choices.", Logic: "You override gut answers and reason things through." };
const BLIND = { Focus: "flashy distractions can pull your attention away.", Memory: "long lists slip away, so write things down.", Reflex: "you may prefer deliberate choices over snap ones.", Scepticism: "you tend to trust first impressions.", Empathy: "you tend to back your own judgement over other people's.", Logic: "tricky questions can trigger a gut answer first." };

function finish(type, data, title) {
    results[type] = data;
    persist();
    refreshUI();
    showResult(title, AXES[type].line(data), type, true);
}

let activeTimer = null;
let reflexTimeout = null;
let reflexStart = 0;
let memorySequence = [];
let memoryLevel = 3;
let memoryInput = "";
let memoryShowing = false;
let decisionIndex = 0;

function createModal() {
    const modal = document.createElement("div");
    modal.id = "experiment-modal";
    modal.className = "modal";

    modal.innerHTML = `
        <div class="modal-content">
            <button class="close-modal" aria-label="Close experiment">✕</button>
            <div id="experiment-body"></div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector(".close-modal").addEventListener("click", closeModal);

    modal.addEventListener("click", function(event) {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape") closeModal();
    });
}

function openModal() {
    document.getElementById("experiment-modal").classList.add("active");
}

function closeModal() {
    const modal = document.getElementById("experiment-modal");

    if (activeTimer) clearInterval(activeTimer);
    if (reflexTimeout) clearTimeout(reflexTimeout);

    activeTimer = null;
    reflexTimeout = null;

    modal.classList.remove("active");
}

function showContent(content) {
    document.getElementById("experiment-body").innerHTML = content;
}

function startExperiment(index) {
    const experiment = experiments[index];

    if (!experiment) return;

    openModal();

    showContent(`
        <p class="modal-category">${experiment.category}</p>
        <h2>${experiment.title}</h2>
        <p class="modal-description">${experiment.description}</p>
        <div class="experiment-area">
            <button class="start-test" id="begin-test">BEGIN EXPERIMENT ↗</button>
        </div>
    `);

    document.getElementById("begin-test").addEventListener("click", function() {
        if (experiment.type === "colour") startColourTest();
        if (experiment.type === "memory") startMemoryTest();
        if (experiment.type === "reflex") startReflexTest();
        if (experiment.type === "reality") startRealityTest();
        if (experiment.type === "decision") startDecisionTest();
        if (experiment.type === "games") startMindGames();
    });
}

// 1. COLOUR TRAP

function startColourTest() {
    const colours = ["RED", "BLUE", "GREEN", "YELLOW"];
    const colourValues = ["#ff5555", "#5b9dff", "#c5ff41", "#ffdc55"];

    let score = 0;
    let question = 0;
    let currentColour = 0;
    let totalMs = 0, shownAt = 0;

    function nextQuestion() {
        if (question === 8) {
            finish("colour", { score, avg: Math.round(totalMs / 8) }, "COLOUR TRAP COMPLETE");
            return;
        }

        const wordIndex = Math.floor(Math.random() * 4);
        currentColour = Math.floor(Math.random() * 4);

        if (wordIndex === currentColour) {
            currentColour = (currentColour + 1) % 4;
        }

        showContent(`
            <p class="modal-category">ATTENTION TEST</p>
            <h2>THE COLOUR TRAP</h2>
            <p class="modal-description">Choose the COLOUR of the text, not the word.</p>
            <p class="question-count">QUESTION ${question + 1} / 8</p>
            <div class="colour-word" style="color:${colourValues[currentColour]}">
                ${colours[wordIndex]}
            </div>
            <div class="answer-grid">
                ${colours.map((colour, i) =>
                    `<button class="answer-btn" data-answer="${i}">${colour}</button>`
                ).join("")}
            </div>
            <p class="score-label">SCORE: ${score}</p>
        `);

        shownAt = performance.now();
        document.querySelectorAll(".answer-btn").forEach(button => {
            button.addEventListener("click", function() {
                totalMs += performance.now() - shownAt;
                if (Number(this.dataset.answer) === currentColour) score++;

                question++;
                nextQuestion();
            });
        });
    }

    nextQuestion();
}

// 2. MEMORY OVERLOAD

function startMemoryTest() {
    memoryLevel = 3;
    memoryInput = "";
    showMemorySequence();
}

function showMemorySequence() {
    memorySequence = Array.from(
        { length: memoryLevel },
        () => Math.floor(Math.random() * 9) + 1
    );

    memoryShowing = true;

    showContent(`
        <p class="modal-category">MEMORY TEST</p>
        <h2>MEMORY OVERLOAD</h2>
        <p class="modal-description">Memorise this sequence. You have 3 seconds.</p>
        <div class="memory-display" id="memory-display">${memorySequence.join(" ")}</div>
        <p class="question-count">LEVEL ${memoryLevel}</p>
    `);

    setTimeout(() => {
        if (!document.getElementById("memory-display")) return;

        memoryShowing = false;

        showContent(`
            <p class="modal-category">MEMORY TEST</p>
            <h2>YOUR TURN.</h2>
            <p class="modal-description">Enter the sequence in the correct order.</p>
            <input class="memory-input" id="memory-input" placeholder="Enter numbers" inputmode="numeric" autocomplete="off">
            <button class="start-test" id="submit-memory">SUBMIT ANSWER ↗</button>
        `);

        document.getElementById("submit-memory").addEventListener("click", checkMemory);
    }, 3000);
}

function checkMemory() {
    const answer = document.getElementById("memory-input").value.replace(/\s/g, "");

    if (answer === memorySequence.join("")) {
        memoryLevel++;
        showContent(`
            <h2>PERFECT MEMORY.</h2>
            <p class="modal-description">You remembered the sequence correctly.</p>
            <button class="start-test" id="next-level">NEXT LEVEL ↗</button>
        `);

        document.getElementById("next-level").addEventListener("click", showMemorySequence);
    } else {
        finish("memory", { span: memoryLevel - 1 }, "MEMORY TEST COMPLETE");
    }
}

// 3. REFLEX LAB

function startReflexTest() {
    showContent(`
        <p class="modal-category">REACTION TEST</p>
        <h2>REFLEX LAB</h2>
        <p class="modal-description">Click the button below. Wait until it turns GREEN.</p>
        <button class="reflex-box waiting" id="reflex-box">CLICK TO BEGIN</button>
    `);

    const box = document.getElementById("reflex-box");

    box.addEventListener("click", function begin() {
        box.removeEventListener("click", begin);

        box.textContent = "WAIT FOR GREEN...";
        box.onclick = () => {
            clearTimeout(reflexTimeout);
            earlyClicks++;
            showResult("TOO EARLY!", "You clicked before the screen turned green. Wait for the signal, then react.", "reflex", false);
        };
        box.className = "reflex-box waiting";

        reflexTimeout = setTimeout(() => {
            if (!document.getElementById("reflex-box")) return;

            box.className = "reflex-box ready";
            box.textContent = "CLICK NOW!";
            reflexStart = performance.now();

            box.onclick = () => {
                const reaction = Math.round(performance.now() - reflexStart);

                finish("reflex", { ms: reaction, early: earlyClicks }, "REACTION RECORDED");
                earlyClicks = 0;
            };
        }, 1500 + Math.random() * 3000);
    });
}

// 4. REALITY GLITCH

function startRealityTest() {
    const fin = (x, y, d) => `<path d="M${x} ${y} l${d} -14 M${x} ${y} l${d} 14"/>`;

    showContent(`
        <p class="modal-category">PERCEPTION TEST</p>
        <h2>REALITY GLITCH</h2>
        <p class="modal-description">Which horizontal line is longer? Trust your eyes, or don't.</p>
        <svg class="illusion-svg" viewBox="0 0 240 120" role="img" aria-label="Two horizontal lines with different arrow ends">
            <g>
                <line x1="40" y1="30" x2="200" y2="30"/>${fin(40, 30, 18)}${fin(200, 30, -18)}
                <line x1="40" y1="90" x2="200" y2="90"/>${fin(40, 90, -18)}${fin(200, 90, 18)}
            </g>
        </svg>
        <div class="answer-grid">
            <button class="answer-btn" data-pick="top">TOP LINE</button>
            <button class="answer-btn" data-pick="bottom">BOTTOM LINE</button>
            <button class="answer-btn" data-pick="equal" style="grid-column:1/-1">THEY'RE EQUAL</button>
        </div>
    `);

    document.querySelectorAll("[data-pick]").forEach(button => {
        button.addEventListener("click", () => {
            finish("reality", { pick: button.dataset.pick }, "THE LINES ARE IDENTICAL");
        });
    });
}

// 5. DECISION ROOM

const decisions = [
    {
        question: "You find a wallet containing money and an ID. What do you do?",
        options: ["Return it to its owner", "Hand it to the authorities", "Keep the money"],
        tags: ["other", "rule", "self"]
    },
    {
        question: "You have one free hour. What do you choose?",
        options: ["Learn something new", "Relax and recharge", "Spend time with someone"],
        tags: ["growth", "rest", "other"]
    },
    {
        question: "You face a difficult challenge. Your first instinct?",
        options: ["Plan every step", "Jump straight in", "Ask someone for advice"],
        tags: ["plan", "act", "other"]
    }
];

let decisionAnswers = [];

function startDecisionTest() {
    decisionIndex = 0;
    decisionAnswers = [];
    showDecision();
}

function showDecision() {
    if (decisionIndex >= decisions.length) {
        finish("decision", { tags: decisionAnswers, other: decisionAnswers.filter(t => t === "other").length }, "DECISION ROOM COMPLETE");
        return;
    }

    const item = decisions[decisionIndex];

    showContent(`
        <p class="modal-category">DECISION TEST</p>
        <h2>THE DECISION ROOM</h2>
        <p class="question-count">SCENARIO ${decisionIndex + 1} / ${decisions.length}</p>
        <p class="decision-question">${item.question}</p>
        <div class="decision-options">
            ${item.options.map((option, i) =>
                `<button class="answer-btn" data-choice="${i}">${option}</button>`
            ).join("")}
        </div>
    `);

    document.querySelectorAll("[data-choice]").forEach(button => {
        button.addEventListener("click", function() {
            decisionAnswers.push(item.tags[Number(this.dataset.choice)]);
            decisionIndex++;
            showDecision();
        });
    });
}

// 6. MIND GAMES

function startMindGames() {
    const questions = [
        {
            question: "A bat and a ball cost ₹110 together. The bat costs ₹100 more than the ball. How much does the ball cost?",
            accept: ["5", "5rupees", "five"],
            explanation: "The ball costs ₹5 and the bat costs ₹105. Together, they cost ₹110."
        },
        {
            question: "If you overtake the person in second place in a race, what position are you in?",
            accept: ["second", "2nd", "2", "secondplace"],
            explanation: "You take the second person's position. You are now in second place."
        },
        {
            question: "How many months have 28 days?",
            accept: ["12", "twelve", "all", "allofthem"],
            explanation: "Every month has at least 28 days!"
        }
    ];

    let current = 0;
    let right = 0;

    function showPuzzle() {
        const item = questions[current];

        showContent(`
            <p class="modal-category">COGNITIVE CHALLENGE</p>
            <h2>MIND GAMES</h2>
            <p class="question-count">PUZZLE ${current + 1} / ${questions.length}</p>
            <p class="decision-question">${item.question}</p>
            <input class="memory-input" id="puzzle-answer" placeholder="Your answer">
            <button class="start-test" id="check-puzzle">SUBMIT ↗</button>
        `);

        document.getElementById("check-puzzle").addEventListener("click", () => {
            const answer = document.getElementById("puzzle-answer").value.toLowerCase().replace(/[₹.\s]/g, "");

            if (item.accept.includes(answer)) {
                right++;
                showContent(`
                    <h2>CORRECT!</h2>
                    <p class="modal-description">${item.explanation}</p>
                    <button class="start-test" id="continue-puzzle">CONTINUE ↗</button>
                `);
            } else {
                showContent(`
                    <h2>NOT QUITE.</h2>
                    <p class="modal-description">${item.explanation}</p>
                    <button class="start-test" id="continue-puzzle">CONTINUE ↗</button>
                `);
            }

            document.getElementById("continue-puzzle").addEventListener("click", () => {
                current++;

                if (current < questions.length) {
                    showPuzzle();
                } else {
                    finish("games", { right }, "MIND GAMES COMPLETE");
                }
            });
        });
    }

    showPuzzle();
}

// RESULT SCREEN

function showResult(title, description, type, scored) {
    const meter = scored ? `<div class="score-meter"><span>${AXES[type].name.toUpperCase()} SCORE</span><b>${AXES[type].calc(results[type])}/100</b><i style="width:${AXES[type].calc(results[type])}%"></i></div>` : "";

    showContent(`
        <p class="modal-category">${scored ? "EXPERIMENT FINISHED" : "FALSE START"}</p>
        <div class="result-symbol">${scored ? "✳" : "!"}</div>
        <h2>${title}</h2>
        <p class="modal-description">${description}</p>
        ${meter}
        <div class="result-actions">
            ${type ? '<button class="start-test alt" id="retry-test">TRY AGAIN ↗</button>' : ""}
            <button class="start-test" id="close-result">${scored ? "VIEW MY REPORT ↗" : "RETURN TO LAB ↗"}</button>
        </div>
    `);

    if (type) $("retry-test").addEventListener("click", () => startExperiment(experiments.findIndex(e => e.type === type)));
    $("close-result").addEventListener("click", () => {
        closeModal();
        if (scored) $("report").scrollIntoView({ behavior: "smooth" });
    });
}

// LAB REPORT

function radarSVG(vals) {
    const keys = Object.keys(AXES), c = 170, R = 110;
    const pt = (i, r) => { const a = (-90 + i * 60) * Math.PI / 180; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
    const ring = f => keys.map((_, i) => pt(i, R * f).join(",")).join(" ");
    return `<svg viewBox="0 0 340 340" role="img" aria-label="Radar chart of your six scores">`
        + [0.25, 0.5, 0.75, 1].map(f => `<polygon class="r-ring" points="${ring(f)}"/>`).join("")
        + keys.map((k, i) => {
            const [x, y] = pt(i, R), [lx, ly] = pt(i, R + 24);
            return `<line class="r-axis" x1="${c}" y1="${c}" x2="${x}" y2="${y}"/><text class="r-label${results[k] ? "" : " off"}" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle">${AXES[k].name.toUpperCase()}</text>`;
        }).join("")
        + `<polygon class="r-shape" points="${keys.map((k, i) => pt(i, R * (vals[k] || 0) / 100).join(",")).join(" ")}"/>`
        + keys.filter(k => results[k]).map(k => { const [x, y] = pt(keys.indexOf(k), R * vals[k] / 100); return `<circle class="r-dot" cx="${x}" cy="${y}" r="4"/>`; }).join("")
        + `</svg>`;
}

function reportText() {
    const keys = Object.keys(AXES), done = keys.filter(k => results[k]);
    const vals = {};
    done.forEach(k => vals[k] = AXES[k].calc(results[k]));
    const ranked = done.slice().sort((a, b) => vals[b] - vals[a]);
    return { keys, done, vals, ranked };
}

function refreshUI() {
    const { keys, done, vals, ranked } = reportText();

    cards.forEach((card, i) => {
        const t = experiments[i].type;
        let tag = card.querySelector(".card-status");
        if (!tag) { tag = document.createElement("span"); tag.className = "card-status"; card.querySelector("a").before(tag); }
        tag.classList.toggle("done", !!results[t]);
        tag.textContent = results[t] ? `✓ ${AXES[t].name.toUpperCase()} ${vals[t]}/100` : "○ NOT TAKEN YET";
    });

    $("nav-count").textContent = `${done.length}/6`;
    $("report-chart").innerHTML = radarSVG(vals);
    $("subject-id").textContent = `SUBJECT #${results._id}  ·  ${done.length}/6 COMPLETE`;
    $("progress-bar").style.width = done.length / 6 * 100 + "%";

    if (done.length < 3) {
        $("archetype").textContent = "PROFILE LOCKED";
        $("archetype-text").textContent = `Complete ${3 - done.length} more experiment${3 - done.length > 1 ? "s" : ""} to reveal your mind archetype.`;
    } else {
        const low = ranked[ranked.length - 1];
        $("archetype").textContent = `THE ${ADJ[AXES[ranked[0]].name]} ${NOUN[AXES[ranked[1]].name]}`;
        $("archetype-text").textContent = `${STR[AXES[ranked[0]].name]} ${STR[AXES[ranked[1]].name]} Blind spot: ${BLIND[AXES[low].name]}` + (done.length < 6 ? ` (Provisional: ${6 - done.length} test${done.length < 5 ? "s" : ""} left.)` : "");
    }

    $("insight-list").innerHTML = keys.map((k, i) => results[k]
        ? `<li><span>${AXES[k].name.toUpperCase()}</span><b>${vals[k]}</b><p>${AXES[k].line(results[k])}</p></li>`
        : `<li class="locked"><span>${AXES[k].name.toUpperCase()}</span><b>–</b><p>Not tested yet. <button class="link-btn" data-run="${i}">TAKE EXPERIMENT ↗</button></p></li>`).join("");

    $("next-test").style.display = done.length === 6 ? "none" : "";
}

// INITIALISE WEBSITE

createModal();

cards.forEach((card, index) => {
    const link = card.querySelector("a");

    link.addEventListener("click", function(event) {
        event.preventDefault();
        startExperiment(index);
    });
});

// LIVE LAB CLOCK

function updateLabClock() {
    const clock = document.getElementById("lab-clock");

    if (clock) {
        clock.textContent = new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });
    }
}

updateLabClock();
setInterval(updateLabClock, 1000);


// SCROLL REVEAL ANIMATIONS

const revealElements = document.querySelectorAll(
    ".section-heading, .experiment-card, .about"
);

revealElements.forEach(element => {
    element.classList.add("reveal");
});

const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            revealObserver.unobserve(entry.target);
        }
    });
}, {
    threshold: 0.12
});

revealElements.forEach(element => {
    revealObserver.observe(element);
});


// REPORT + MENU INTERACTIONS

refreshUI();

$("insight-list").addEventListener("click", e => {
    const b = e.target.closest("[data-run]");
    if (b) startExperiment(Number(b.dataset.run));
});

$("next-test").addEventListener("click", () => {
    startExperiment(experiments.findIndex(e => !results[e.type]));
});

$("copy-report").addEventListener("click", function() {
    const { keys, done, vals } = reportText();
    const text = `THE HUMAN EXPERIMENT, Subject #${results._id}\n${$("archetype").textContent}\n` + done.map(k => `${AXES[k].name}: ${vals[k]}/100`).join("\n");
    const btn = this;
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
        () => { btn.textContent = "COPIED ✓"; },
        () => { btn.textContent = "COPY NOT SUPPORTED"; }
    );
    setTimeout(() => { btn.textContent = "COPY SUMMARY"; }, 1800);
});

$("reset-report").addEventListener("click", () => {
    if (!confirm("Clear all your results and start a new subject file?")) return;
    results = { _id: String(Math.floor(1000 + Math.random() * 9000)) };
    persist();
    refreshUI();
});

const menuBtn = document.querySelector(".menu-toggle");
menuBtn.addEventListener("click", () => {
    const open = $("nav-links").classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
});
$("nav-links").addEventListener("click", () => {
    $("nav-links").classList.remove("open");
    menuBtn.setAttribute("aria-expanded", false);
});
