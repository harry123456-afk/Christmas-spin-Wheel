// ---------- CONFIG ----------
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwbNSC_gzvUQ1dSo8if_TXeFEvKoOrwJl86WoDQew_RmyH0COgb5s2sBUkf4xJy5rxD/exec";
// ----------------------------

const canvas = document.getElementById('wheel');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const resultDiv = document.getElementById('result');

let friends = [];  
let startAngle = 0;
let arc = 0;
let isSpinning = false;

const center = { x: canvas.width / 2, y: canvas.height / 2 };
const radius = Math.min(canvas.width, canvas.height) / 2 - 4;
const pointerAngle = -Math.PI / 2;

// ---------- LOAD FRIENDS FROM GOOGLE APPS SCRIPT BACKEND ----------
async function loadFriends() {
    try {
        const res = await fetch(APPS_SCRIPT_URL);
        const data = await res.json();

        friends = data.names.map(n => ({ Name: n }));
        arc = (2 * Math.PI) / friends.length;

        drawWheel();

        if (friends.length === 0) {
            resultDiv.textContent = "No more people in the list!";
        }
    } catch (err) {
        console.error(err);
        resultDiv.textContent = "Error loading list.";
    }
}

// ---------- DELETE FRIEND FROM GOOGLE SHEET ----------
async function deleteFriend(name) {
    try {
        await fetch(APPS_SCRIPT_URL + "?delete=" + encodeURIComponent(name), {
            method: "POST"
        });
    } catch (err) {
        console.error("Delete error", err);
    }
}

// ---------- DRAW WHEEL ----------
function drawWheel() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const colors = ['#FF8A80','#FFD180','#FFFF8D','#CCFF90','#80D8FF','#B388FF', '#FF80AB'];

    for (let i = 0; i < friends.length; i++) {
        const angle = startAngle + i * arc;

        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.arc(center.x, center.y, radius, angle, angle + arc);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();
        ctx.closePath();

        // text
        ctx.save();
        const textAngle = angle + arc / 2;
        const textX = center.x + Math.cos(textAngle) * (radius * 0.6);
        const textY = center.y + Math.sin(textAngle) * (radius * 0.6);

        ctx.translate(textX, textY);
        ctx.rotate(textAngle);
        ctx.fillStyle = "#000";
        ctx.font = "bold 14px Arial";
        ctx.textAlign = "center";
        ctx.fillText(friends[i].Name, 0, 0);

        ctx.restore();
    }
}

// ---------- WHICH FRIEND IS SELECTED ----------
function getSelectedIndex() {
    let relative = pointerAngle - startAngle;
    relative = ((relative % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return Math.floor(relative / arc);
}

// ---------- SPIN ----------
function spin() {
    if (isSpinning || friends.length === 0) return;

    isSpinning = true;
    resultDiv.textContent = "";

    const spins = Math.floor(Math.random() * 3) + 4;
    const pickedIndex = Math.floor(Math.random() * friends.length);

    const finalStart = pointerAngle - (pickedIndex + 0.5) * arc + spins * 2 * Math.PI;

    const initial = startAngle;
    const duration = 4500;
    const startTime = performance.now();

    function animate(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        startAngle = initial + (finalStart - initial) * ease;

        drawWheel();

        if (t < 1) requestAnimationFrame(animate);
        else {
            isSpinning = false;

            const winner = friends[pickedIndex].Name;
            resultDiv.innerHTML = `🎉 <strong>${winner}</strong>`;

            // delete permanently
            deleteFriend(winner).then(() => {
                friends.splice(pickedIndex, 1);

                if (friends.length > 0) {
                    arc = (2 * Math.PI) / friends.length;
                }

                drawWheel();
                resultDiv.innerHTML += `<div style="font-size:13px;margin-top:6px;">Removed from sheet.</div>`;
            });
        }
    }

    requestAnimationFrame(animate);
}

spinBtn.addEventListener("click", spin);

loadFriends();
