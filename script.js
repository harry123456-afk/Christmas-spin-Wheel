// ---------- CONFIG ----------
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3ob8z5ewNQX9giFoZxV1YSIyiS735_G9wvI2-ZRjtQeXanisukXbiViSfRLD083Vi-Nf-8Sqon1wn/pub?output=csv";
// Replace with the Apps Script web app URL you deployed:
const APPS_SCRIPT_DELETE_URL = "https://script.google.com/a/macros/ai.ajce.in/s/AKfycbwbNSC_gzvUQ1dSo8if_TXeFEvKoOrwJl86WoDQew_RmyH0COgb5s2sBUkf4xJy5rxD/exec";
// Same secret token you put in your Apps Script code:
const DELETE_TOKEN = "CHANGE_THIS_TO_A_RANDOM_SECRET";
// ----------------------------

const canvas = document.getElementById('wheel');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const resultDiv = document.getElementById('result');
const sheetUrlSpan = document.getElementById('sheetUrl');

let friends = []; // array of objects {Name, Email, PhotoURL}
let startAngle = 0;
let arc = 0;
let isSpinning = false;
const center = { x: canvas.width / 2, y: canvas.height / 2 };
const radius = Math.min(canvas.width, canvas.height) / 2 - 4;
const pointerAngle = -Math.PI / 2; // top

sheetUrlSpan.textContent = SHEET_CSV_URL;

// --- UTIL: parse CSV string into array of objects
function parseCSV(csvText) {
  const lines = csvText.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  const rows = lines.slice(1);
  return rows.map(r => {
    const cols = r.split(',').map(c => c.trim());
    const obj = {};
    headers.forEach((h, i) => obj[h] = cols[i] ? cols[i] : '');
    return obj;
  });
}

// --- Load sheet data (CSV) and update wheel
async function loadSheet() {
  try {
    const res = await fetch(SHEET_CSV_URL);
    if (!res.ok) throw new Error('Could not fetch sheet');
    const csv = await res.text();
    const arr = parseCSV(csv);
    // Map to friends with Name mandatory
    friends = arr.filter(row => row.Name && row.Name.trim().length > 0).map(r => ({
      Name: r.Name.trim(),
      Email: r.Email ? r.Email.trim() : '',
      PhotoURL: r.PhotoURL ? r.PhotoURL.trim() : ''
    }));
    if (friends.length === 0) {
      resultDiv.textContent = "No friends found in sheet.";
    }
    arc = (2 * Math.PI) / Math.max(1, friends.length);
    drawWheel();
  } catch (err) {
    console.error(err);
    resultDiv.textContent = "Error loading sheet: " + err.message;
  }
}

// --- Draw wheel slices and labels
function drawWheel() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // background circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius + 4, 0, 2*Math.PI);
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  ctx.fill();
  ctx.restore();

  const colors = ['#FF8A80','#FFD180','#FFFF8D','#CCFF90','#80D8FF','#B388FF', '#FF80AB'];
  for (let i = 0; i < friends.length; i++) {
    const angle = startAngle + i * arc;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.arc(center.x, center.y, radius, angle, angle + arc);
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();

    // write text along the slice: place at middle of slice
    ctx.save();
    const textAngle = angle + arc / 2;
    const textX = center.x + Math.cos(textAngle) * (radius * 0.6);
    const textY = center.y + Math.sin(textAngle) * (radius * 0.6);
    ctx.translate(textX, textY);
    ctx.rotate(textAngle);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(friends[i].Name, 0, 0);
    ctx.restore();
  }
}

// --- Compute selected index given current startAngle and pointerAngle
function getSelectedIndex() {
  // relative angle from startAngle to pointer
  const twoPi = 2 * Math.PI;
  let relative = pointerAngle - startAngle; // may be negative
  // normalize to [0, 2pi)
  relative = ((relative % twoPi) + twoPi) % twoPi;
  // index is floor(relative / arc)
  const index = Math.floor(relative / arc);
  // ensure in range
  return ((index % friends.length) + friends.length) % friends.length;
}

// --- Delete name from sheet via Apps Script
async function deleteFromSheet(name) {
  try {
    const url = `${APPS_SCRIPT_DELETE_URL}?name=${encodeURIComponent(name)}&token=${encodeURIComponent(DELETE_TOKEN)}`;
    const res = await fetch(url);
    const text = await res.text();
    console.log('Delete response:', text);
    return text;
  } catch (err) {
    console.error('Delete error', err);
    return 'Error';
  }
}

// --- Spin animation
function spin() {
  if (isSpinning || friends.length === 0) return;
  isSpinning = true;
  resultDiv.textContent = '';

  // Choose a random target rotation (radians)
  const spins = Math.floor(Math.random() * 3) + 4; // 4 to 6 full turns
  const randomSlice = Math.floor(Math.random() * friends.length);
  // compute target such that the pointer will land inside the chosen slice
  const targetAngleForIndex = startAngle + (randomSlice + 0.5) * arc;
  const twoPi = 2 * Math.PI;
  const current = startAngle % twoPi;
  // we want final startAngle such that pointerAngle is inside that slice:
  // pointerAngle - finalStartAngle ≈ (randomSlice + 0.5)*arc (mod 2pi)
  // Solve for finalStartAngle = pointerAngle - (randomSlice + 0.5)*arc + spins*2pi
  const finalStart = pointerAngle - (randomSlice + 0.5) * arc + spins * twoPi;

  const duration = 4500 + Math.random() * 1200; // ms
  const startTime = performance.now();
  const initial = startAngle;

  function animate(now) {
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / duration);
    // ease out cubic
    const ease = 1 - Math.pow(1 - t, 3);
    startAngle = initial + (finalStart - initial) * ease;
    drawWheel();
    if (t < 1) {
      requestAnimationFrame(animate);
    } else {
      isSpinning = false;
      // compute result
      const idx = getSelectedIndex();
      const picked = friends[idx];
      resultDiv.innerHTML = `🎉 <strong>${picked.Name}</strong>`;
      // call delete API and then update list
      deleteFromSheet(picked.Name).then(() => {
        // remove locally too for immediate UX
        friends.splice(idx, 1);
        if (friends.length > 0) {
          arc = (2 * Math.PI) / friends.length;
        } else {
          arc = 2 * Math.PI;
        }
        // small delay then redraw & show message
        setTimeout(() => {
          drawWheel();
          resultDiv.innerHTML += `<div style="font-weight:normal; font-size:13px; margin-top:6px;">Removed ${picked.Name} from the list.</div>`;
        }, 600);
      });
    }
  }

  requestAnimationFrame(animate);
}

// --- Bind
spinBtn.addEventListener('click', spin);

// load on start
loadSheet();
