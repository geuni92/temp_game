const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const livesEl = document.querySelector("#lives");
const levelEl = document.querySelector("#level");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");

const state = {
  score: 0,
  lives: 3,
  level: 1,
  running: false,
  paused: false,
  keys: new Set(),
  particles: [],
};

const paddle = {
  width: 150,
  height: 18,
  x: 405,
  y: 560,
  speed: 780,
  targetX: null,
};

const ball = {
  x: 480,
  y: 520,
  radius: 10,
  speed: 455,
  dx: 280,
  dy: -340,
};

let bricks = [];
let lastTime = 0;
let animationId = 0;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  canvas.logicalWidth = rect.width;
  canvas.logicalHeight = rect.height;
  fitEntities();
}

function fitEntities() {
  const width = canvas.logicalWidth || 960;
  const height = canvas.logicalHeight || 620;
  paddle.width = Math.max(82, Math.min(160, width * 0.16));
  paddle.height = Math.max(13, Math.min(18, height * 0.03));
  paddle.y = height - Math.max(34, height * 0.075);
  paddle.x = Math.min(Math.max(0, paddle.x), width - paddle.width);
  ball.radius = Math.max(7, Math.min(10, width * 0.012));
}

function makeBricks() {
  const width = canvas.logicalWidth || 960;
  const rows = Math.min(8, 4 + state.level);
  const columns = width < 620 ? 7 : 10;
  const gap = width < 620 ? 6 : 8;
  const side = width < 620 ? 12 : 26;
  const top = width < 620 ? 54 : 66;
  const brickWidth = (width - side * 2 - gap * (columns - 1)) / columns;
  const brickHeight = width < 620 ? 18 : 24;
  const colors = ["#28d7a1", "#55a7ff", "#ffcc4d", "#ff7a59", "#d96cff"];

  bricks = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      bricks.push({
        x: side + column * (brickWidth + gap),
        y: top + row * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        strength: row < 2 + Math.floor(state.level / 2) ? 2 : 1,
        color: colors[(row + column) % colors.length],
      });
    }
  }
}

function resetBall(serveDown = false) {
  const width = canvas.logicalWidth || 960;
  ball.x = paddle.x + paddle.width / 2;
  ball.y = paddle.y - ball.radius - 4;
  const angle = (Math.random() * 0.34 + 0.23) * Math.PI;
  const direction = Math.random() > 0.5 ? 1 : -1;
  const speed = ball.speed + state.level * 18;
  ball.dx = Math.cos(angle) * speed * direction;
  ball.dy = Math.sin(angle) * speed * (serveDown ? 1 : -1);
  ball.x = Math.min(Math.max(ball.radius, ball.x), width - ball.radius);
}

function startGame() {
  if (!bricks.length || state.lives <= 0) {
    state.score = 0;
    state.lives = 3;
    state.level = 1;
    paddle.x = ((canvas.logicalWidth || 960) - paddle.width) / 2;
    makeBricks();
  }
  state.running = true;
  state.paused = false;
  overlay.classList.add("hidden");
  pauseButton.textContent = "II";
  resetBall();
  syncHud();
}

function togglePause() {
  if (!state.running) {
    startGame();
    return;
  }
  state.paused = !state.paused;
  pauseButton.textContent = state.paused ? "▶" : "II";
  if (state.paused) {
    showOverlay("일시정지", "스페이스바로 재개", "재개");
  } else {
    overlay.classList.add("hidden");
  }
}

function showOverlay(title, subtitle, buttonText) {
  overlay.querySelector("h1").textContent = title;
  overlay.querySelector("p").textContent = subtitle;
  startButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function syncHud() {
  scoreEl.textContent = state.score;
  livesEl.textContent = state.lives;
  levelEl.textContent = state.level;
}

function update(dt) {
  const width = canvas.logicalWidth || 960;
  const height = canvas.logicalHeight || 620;

  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) {
    paddle.x -= paddle.speed * dt;
    paddle.targetX = null;
  }
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) {
    paddle.x += paddle.speed * dt;
    paddle.targetX = null;
  }
  if (paddle.targetX !== null) {
    paddle.x += (paddle.targetX - paddle.width / 2 - paddle.x) * Math.min(1, dt * 14);
  }
  paddle.x = Math.min(Math.max(0, paddle.x), width - paddle.width);

  ball.x += ball.dx * dt;
  ball.y += ball.dy * dt;

  if (ball.x < ball.radius || ball.x > width - ball.radius) {
    ball.x = Math.min(Math.max(ball.radius, ball.x), width - ball.radius);
    ball.dx *= -1;
    burst(ball.x, ball.y, "#f3f6fb", 4);
  }
  if (ball.y < ball.radius) {
    ball.y = ball.radius;
    ball.dy *= -1;
    burst(ball.x, ball.y, "#f3f6fb", 4);
  }

  const paddleHit =
    ball.y + ball.radius >= paddle.y &&
    ball.y - ball.radius <= paddle.y + paddle.height &&
    ball.x >= paddle.x &&
    ball.x <= paddle.x + paddle.width &&
    ball.dy > 0;

  if (paddleHit) {
    const impact = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
    const speed = Math.hypot(ball.dx, ball.dy) * 1.014;
    ball.dx = impact * speed * 0.78;
    ball.dy = -Math.sqrt(Math.max(speed * speed - ball.dx * ball.dx, 0));
    ball.y = paddle.y - ball.radius - 1;
    burst(ball.x, paddle.y, "#28d7a1", 8);
  }

  for (const brick of bricks) {
    if (!brick || !collides(ball, brick)) continue;
    const overlapLeft = ball.x + ball.radius - brick.x;
    const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
    const overlapTop = ball.y + ball.radius - brick.y;
    const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);
    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapLeft || minOverlap === overlapRight) {
      ball.dx *= -1;
    } else {
      ball.dy *= -1;
    }

    brick.strength -= 1;
    burst(ball.x, ball.y, brick.color, 12);
    if (brick.strength <= 0) {
      state.score += 10 * state.level;
      bricks = bricks.filter((item) => item !== brick);
    } else {
      state.score += 3;
    }
    syncHud();
    break;
  }

  if (ball.y > height + ball.radius * 4) {
    state.lives -= 1;
    syncHud();
    if (state.lives <= 0) {
      state.running = false;
      showOverlay("게임 오버", `점수 ${state.score}`, "다시 시작");
    } else {
      resetBall();
    }
  }

  if (bricks.length === 0) {
    state.level += 1;
    state.score += 100;
    makeBricks();
    resetBall();
    syncHud();
  }

  updateParticles(dt);
}

function collides(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

function burst(x, y, color, amount) {
  for (let i = 0; i < amount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 180 + 60;
    state.particles.push({
      x,
      y,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      life: Math.random() * 0.35 + 0.24,
      color,
    });
  }
}

function updateParticles(dt) {
  state.particles = state.particles.filter((particle) => {
    particle.life -= dt;
    particle.x += particle.dx * dt;
    particle.y += particle.dy * dt;
    particle.dy += 420 * dt;
    return particle.life > 0;
  });
}

function draw() {
  const width = canvas.logicalWidth || 960;
  const height = canvas.logicalHeight || 620;
  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#171d27");
  gradient.addColorStop(1, "#0f1218");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  drawGrid(width, height);
  drawBricks();
  drawPaddle();
  drawBall();
  drawParticles();
}

function drawGrid(width, height) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBricks() {
  for (const brick of bricks) {
    ctx.save();
    ctx.fillStyle = brick.color;
    ctx.shadowColor = brick.color;
    ctx.shadowBlur = 12;
    roundRect(brick.x, brick.y, brick.width, brick.height, 5);
    ctx.fill();
    ctx.globalAlpha = brick.strength > 1 ? 0.58 : 0.24;
    ctx.fillStyle = "#ffffff";
    roundRect(brick.x + 5, brick.y + 4, brick.width - 10, 4, 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPaddle() {
  const gradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y);
  gradient.addColorStop(0, "#28d7a1");
  gradient.addColorStop(0.5, "#f3f6fb");
  gradient.addColorStop(1, "#55a7ff");
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.shadowColor = "#28d7a1";
  ctx.shadowBlur = 16;
  roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 8);
  ctx.fill();
  ctx.restore();
}

function drawBall() {
  const glow = ctx.createRadialGradient(ball.x, ball.y, 1, ball.x, ball.y, ball.radius * 2.8);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(0.32, "#ffcc4d");
  glow.addColorStop(1, "rgba(255, 204, 77, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius * 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff3a8";
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles() {
  for (const particle of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, particle.life * 3);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function roundRect(x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function loop(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  if (state.running && !state.paused) {
    update(dt);
  }
  draw();
  animationId = requestAnimationFrame(loop);
}

window.addEventListener("resize", () => {
  resizeCanvas();
  makeBricks();
  resetBall();
});

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "Space") {
    if (!state.running || state.paused) {
      startGame();
    } else {
      togglePause();
    }
    return;
  }
  state.keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  state.keys.delete(event.code);
});

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  paddle.targetX = event.clientX - rect.left;
});

canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  if (!state.running || state.paused) startGame();
});

startButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", togglePause);

resizeCanvas();
makeBricks();
resetBall();
syncHud();
animationId = requestAnimationFrame(loop);
