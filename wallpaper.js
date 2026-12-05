const canvas = document.getElementById("wallpaper");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const bar = document.getElementById("bar");
const densityInput = document.getElementById("density");
const contrastInput = document.getElementById("contrast");
const colorButton = document.getElementById("color");
const invertButton = document.getElementById("invert");
const replayButton = document.getElementById("replay");

const RAMP = ".:-=+*#%@";

let sourceImage = null;
let particles = [];
let cell = 8;
let inverted = false;
let colored = true;
let pointer = { x: -9999, y: -9999, active: false };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function luminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function punchColor(r, g, b) {
  const y = luminance(r, g, b);
  const amount = 1.55;
  const channel = (value) => Math.max(0, Math.min(255, Math.round(y + (value - y) * amount)));
  return [channel(r), channel(g), channel(b)];
}

function scatter(particle) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 120 + Math.random() * Math.max(window.innerWidth, window.innerHeight) * 0.55;
  particle.x = particle.tx + Math.cos(angle) * dist;
  particle.y = particle.ty + Math.sin(angle) * dist;
}

function buildPortrait() {
  if (!sourceImage) return;

  cell = Number(densityInput.value);
  const width = window.innerWidth;
  const height = window.innerHeight;
  const cols = Math.max(1, Math.floor(width / cell));
  const rows = Math.max(1, Math.floor(height / cell));

  const sample = document.createElement("canvas");
  sample.width = cols;
  sample.height = rows;
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true });

  const scale = Math.min(cols / sourceImage.width, rows / sourceImage.height);
  const drawWidth = sourceImage.width * scale;
  const drawHeight = sourceImage.height * scale;
  sampleCtx.fillStyle = "#000";
  sampleCtx.fillRect(0, 0, cols, rows);
  sampleCtx.drawImage(
    sourceImage,
    (cols - drawWidth) / 2,
    (rows - drawHeight) / 2,
    drawWidth,
    drawHeight
  );

  const pixels = sampleCtx.getImageData(0, 0, cols, rows).data;
  const levels = new Float32Array(cols * rows);
  let min = 255;
  let max = 0;

  for (let i = 0; i < levels.length; i += 1) {
    const value = luminance(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
    levels[i] = value;
    if (value < min) min = value;
    if (value > max) max = value;
  }

  const contrast = Number(contrastInput.value);
  const next = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let brightness = (levels[row * cols + col] - min) / (max - min || 1);
      if (inverted) brightness = 1 - brightness;
      brightness = Math.min(1, Math.max(0, (brightness - 0.5) * contrast + 0.5));
      if (brightness < 0.04) continue;

      const glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(brightness * (RAMP.length - 1)))];
      const pixel = (row * cols + col) * 4;
      const [red, green, blue] = punchColor(pixels[pixel], pixels[pixel + 1], pixels[pixel + 2]);
      const particle = {
        tx: col * cell + cell / 2,
        ty: row * cell + cell / 2,
        char: glyph,
        red,
        green,
        blue,
        alpha: 0.72 + brightness * 0.28,
        phase: Math.random() * Math.PI * 2,
      };
      scatter(particle);
      next.push(particle);
    }
  }

  particles = next;
}

function draw(time) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  ctx.clearRect(0, 0, width, height);
  ctx.font = `${Math.max(8, cell)}px Consolas, "Courier New", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const seconds = time * 0.001;
  for (const particle of particles) {
    particle.x += (particle.tx - particle.x) * 0.055;
    particle.y += (particle.ty - particle.y) * 0.055;

    let x = particle.x;
    let y = particle.y + Math.sin(seconds * 1.3 + particle.phase) * 0.65;

    if (pointer.active) {
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const reach = 90 * 90;
      const distance = dx * dx + dy * dy;
      if (distance < reach && distance > 0.01) {
        const push = (1 - distance / reach) * 18;
        const length = Math.sqrt(distance);
        x += (dx / length) * push;
        y += (dy / length) * push;
      }
    }

    ctx.fillStyle = colored
      ? `rgba(${particle.red}, ${particle.green}, ${particle.blue}, ${particle.alpha})`
      : `rgba(236, 236, 236, ${particle.alpha})`;
    ctx.fillText(particle.char, x, y);
  }

  requestAnimationFrame(draw);
}

function useImage(image) {
  sourceImage = image;
  status.hidden = true;
  bar.hidden = false;
  buildPortrait();
}

function loadPortrait() {
  const image = new Image();
  image.onload = () => useImage(image);
  image.onerror = () => {
    status.hidden = false;
  };
  image.src = "portrait.jpg";
}

densityInput.addEventListener("input", buildPortrait);
contrastInput.addEventListener("input", buildPortrait);

colorButton.addEventListener("click", () => {
  colored = !colored;
  colorButton.textContent = colored ? "Color" : "White";
  colorButton.classList.toggle("is-on", colored);
});

invertButton.addEventListener("click", () => {
  inverted = !inverted;
  invertButton.textContent = inverted ? "Inverted" : "Invert";
  buildPortrait();
});

replayButton.addEventListener("click", () => {
  for (const particle of particles) scatter(particle);
});

window.addEventListener("pointermove", (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
});

window.addEventListener("pointerleave", () => {
  pointer.active = false;
});

window.addEventListener("resize", () => {
  resizeCanvas();
  buildPortrait();
});

resizeCanvas();
requestAnimationFrame(draw);
loadPortrait();
