const canvas = document.getElementById('pongCanvas');
const ctx = canvas.getContext('2d');

// Elementos da Interface
const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const p1LabelEl = document.getElementById('p1-label');
const p2LabelEl = document.getElementById('p2-label');

const startOverlay = document.getElementById('start-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const difficultyGroup = document.getElementById('difficulty-group');

const winnerText = document.getElementById('winner-text');
const finalScoreText = document.getElementById('final-score-text');

const soundBtn = document.getElementById('sound-btn');
const pauseBtn = document.getElementById('pause-btn');
const menuBtn = document.getElementById('menu-btn');

// Configurações do Jogo
const config = {
  mode: '1p',          // '1p' ou '2p'
  difficulty: 'medium', // 'easy', 'medium', 'hard'
  winScore: 7,
  soundEnabled: true
};

// Estado do Jogo
let gameState = 'menu'; // 'menu', 'playing', 'paused', 'gameover'
let p1Score = 0;
let p2Score = 0;
let particles = [];
let ballTrail = [];

// Dimensões e Objetos
const PADDLE_WIDTH = 14;
const PADDLE_HEIGHT = 96;
const PADDLE_SPEED = 7.5;
const BALL_RADIUS = 9;

const player1 = {
  x: 24,
  y: canvas.height / 2 - PADDLE_HEIGHT / 2,
  width: PADDLE_WIDTH,
  height: PADDLE_HEIGHT,
  color: '#00f3ff',
  dy: 0
};

const player2 = {
  x: canvas.width - 24 - PADDLE_WIDTH,
  y: canvas.height / 2 - PADDLE_HEIGHT / 2,
  width: PADDLE_WIDTH,
  height: PADDLE_HEIGHT,
  color: '#ff007f',
  dy: 0
};

const ball = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  radius: BALL_RADIUS,
  speed: 6.5,
  dx: 6.5,
  dy: 0,
  color: '#ffffff'
};

// Sintetizador de Som (Web Audio API - sem arquivos externos)
let audioCtx = null;
function playTone(freq, type = 'sine', duration = 0.08, volume = 0.15) {
  if (!config.soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Efeito de Partículas
function spawnParticles(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1.5;
    particles.push({
      x,
      y,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      radius: Math.random() * 3 + 1.5,
      color,
      alpha: 1
    });
  }
}

// Reiniciar Bola no Centro
function resetBall(direction = 1) {
  ball.x = canvas.width / 2;
  ball.y = canvas.height / 2;
  ball.speed = 6.5;
  const angle = (Math.random() * 0.6 - 0.3); // Ângulo inicial suave
  ball.dx = direction * ball.speed * Math.cos(angle);
  ball.dy = ball.speed * Math.sin(angle);
  ballTrail = [];
}

// Iniciar Partida
function startGame() {
  p1Score = 0;
  p2Score = 0;
  updateScoreboard();

  p1LabelEl.textContent = 'JOGADOR 1';
  p2LabelEl.textContent = config.mode === '1p' ? 'CPU' : 'JOGADOR 2';

  player1.y = canvas.height / 2 - PADDLE_HEIGHT / 2;
  player2.y = canvas.height / 2 - PADDLE_HEIGHT / 2;
  particles = [];

  resetBall(Math.random() < 0.5 ? 1 : -1);
  setOverlay(null);
  gameState = 'playing';
  playTone(520, 'triangle', 0.15, 0.2);
}

function updateScoreboard() {
  p1ScoreEl.textContent = p1Score;
  p2ScoreEl.textContent = p2Score;
}

function setOverlay(activeOverlay) {
  [startOverlay, pauseOverlay, gameoverOverlay].forEach(el => el.classList.remove('active'));
  if (activeOverlay) activeOverlay.classList.add('active');
}

// Controles de Teclado
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;

  if (e.code === 'Space' && (gameState === 'playing' || gameState === 'paused')) {
    e.preventDefault();
    togglePause();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Controles de Mouse e Toque (apenas no modo 1P ou lado correspondente)
function handlePointerMove(clientY) {
  if (gameState !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const scaleY = canvas.height / rect.height;
  const targetY = (clientY - rect.top) * scaleY - PADDLE_HEIGHT / 2;
  player1.y = Math.max(0, Math.min(canvas.height - PADDLE_HEIGHT, targetY));
}

canvas.addEventListener('mousemove', (e) => {
  if (config.mode === '1p') {
    handlePointerMove(e.clientY);
  }
});

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (gameState !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  for (let i = 0; i < e.touches.length; i++) {
    const touch = e.touches[i];
    const touchX = (touch.clientX - rect.left) * scaleX;
    const touchY = (touch.clientY - rect.top) * scaleY - PADDLE_HEIGHT / 2;

    if (config.mode === '1p' || touchX < canvas.width / 2) {
      player1.y = Math.max(0, Math.min(canvas.height - PADDLE_HEIGHT, touchY));
    } else if (config.mode === '2p' && touchX >= canvas.width / 2) {
      player2.y = Math.max(0, Math.min(canvas.height - PADDLE_HEIGHT, touchY));
    }
  }
}, { passive: false });

// Lógica da CPU
function updateAI() {
  const settings = {
    easy: { speed: 4.2, errorMargin: 38 },
    medium: { speed: 6.0, errorMargin: 18 },
    hard: { speed: 8.2, errorMargin: 4 }
  };

  const ai = settings[config.difficulty];
  const paddleCenter = player2.y + player2.height / 2;
  
  // A CPU só reage ativamente quando a bola vem na direção dela
  let targetY = canvas.height / 2;
  if (ball.dx > 0) {
    targetY = ball.y + Math.sin(ball.x * 0.02) * ai.errorMargin;
  }

  if (paddleCenter < targetY - 10) {
    player2.y += ai.speed;
  } else if (paddleCenter > targetY + 10) {
    player2.y -= ai.speed;
  }

  player2.y = Math.max(0, Math.min(canvas.height - player2.height, player2.y));
}

// Atualização da Física
function update() {
  if (gameState !== 'playing') return;

  // Movimento Jogador 1 (Teclado)
  if (config.mode === '1p') {
    if (keys['KeyW'] || keys['ArrowUp']) player1.y -= PADDLE_SPEED;
    if (keys['KeyS'] || keys['ArrowDown']) player1.y += PADDLE_SPEED;
  } else {
    if (keys['KeyW']) player1.y -= PADDLE_SPEED;
    if (keys['KeyS']) player1.y += PADDLE_SPEED;
  }
  player1.y = Math.max(0, Math.min(canvas.height - player1.height, player1.y));

  // Movimento Jogador 2 ou CPU
  if (config.mode === '2p') {
    if (keys['ArrowUp']) player2.y -= PADDLE_SPEED;
    if (keys['ArrowDown']) player2.y += PADDLE_SPEED;
    player2.y = Math.max(0, Math.min(canvas.height - player2.height, player2.y));
  } else {
    updateAI();
  }

  // Rastro da bola
  ballTrail.push({ x: ball.x, y: ball.y });
  if (ballTrail.length > 10) ballTrail.shift();

  // Movimento da Bola
  ball.x += ball.dx;
  ball.y += ball.dy;

  // Colisão com bordas superior e inferior
  if (ball.y - ball.radius <= 0) {
    ball.y = ball.radius;
    ball.dy *= -1;
    playTone(300, 'sine', 0.06);
    spawnParticles(ball.x, ball.y, '#ffffff', 6);
  } else if (ball.y + ball.radius >= canvas.height) {
    ball.y = canvas.height - ball.radius;
    ball.dy *= -1;
    playTone(300, 'sine', 0.06);
    spawnParticles(ball.x, ball.y, '#ffffff', 6);
  }

  // Colisão com Raquete 1
  if (
    ball.dx < 0 &&
    ball.x - ball.radius <= player1.x + player1.width &&
    ball.x + ball.radius >= player1.x &&
    ball.y >= player1.y &&
    ball.y <= player1.y + player1.height
  ) {
    handlePaddleHit(player1, 1);
  }

  // Colisão com Raquete 2
  if (
    ball.dx > 0 &&
    ball.x + ball.radius >= player2.x &&
    ball.x - ball.radius <= player2.x + player2.width &&
    ball.y >= player2.y &&
    ball.y <= player2.y + player2.height
  ) {
    handlePaddleHit(player2, -1);
  }

  // Pontuação
  if (ball.x + ball.radius < 0) {
    p2Score++;
    onPointScored(-1, player2.color);
  } else if (ball.x - ball.radius > canvas.width) {
    p1Score++;
    onPointScored(1, player1.color);
  }

  // Atualizar Partículas
  particles.forEach(p => {
    p.x += p.dx;
    p.y += p.dy;
    p.alpha -= 0.03;
  });
  particles = particles.filter(p => p.alpha > 0);
}

function handlePaddleHit(paddle, direction) {
  // Calcula onde a bola bateu na raquete (-1 no topo, 0 no meio, +1 na base)
  const collidePoint = (ball.y - (paddle.y + paddle.height / 2)) / (paddle.height / 2);
  const bounceAngle = collidePoint * (Math.PI / 3); // Máximo de 60 graus

  // Aumenta levemente a velocidade a cada rebatida
  ball.speed = Math.min(ball.speed + 0.35, 14);
  ball.dx = direction * ball.speed * Math.cos(bounceAngle);
  ball.dy = ball.speed * Math.sin(bounceAngle);

  // Evita que a bola fique presa dentro da raquete
  if (direction === 1) {
    ball.x = paddle.x + paddle.width + ball.radius;
  } else {
    ball.x = paddle.x - ball.radius;
  }

  playTone(480, 'square', 0.07, 0.12);
  spawnParticles(ball.x, ball.y, paddle.color, 14);
}

function onPointScored(nextDirection, color) {
  updateScoreboard();
  playTone(180, 'sawtooth', 0.25, 0.2);
  spawnParticles(ball.x < 0 ? 10 : canvas.width - 10, ball.y, color, 25);

  if (p1Score >= config.winScore || p2Score >= config.winScore) {
    endGame();
  } else {
    resetBall(nextDirection);
  }
}

function endGame() {
  gameState = 'gameover';
  const p1Won = p1Score >= config.winScore;
  const winnerName = p1Won
    ? 'JOGADOR 1 VENCEU!'
    : (config.mode === '1p' ? 'A CPU VENCEU!' : 'JOGADOR 2 VENCEU!');

  winnerText.textContent = winnerName;
  winnerText.style.color = p1Won ? '#00f3ff' : '#ff007f';
  winnerText.style.textShadow = p1Won
    ? '0 0 18px rgba(0, 243, 255, 0.85)'
    : '0 0 18px rgba(255, 0, 127, 0.85)';

  finalScoreText.textContent = `${p1Score} — ${p2Score}`;
  setOverlay(gameoverOverlay);
  playTone(p1Won ? 660 : 220, 'triangle', 0.4, 0.25);
}

// Renderização Gráfica
function draw() {
  // Fundo com leve rastro
  ctx.fillStyle = '#060811';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Linha Central Tracejada
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, 0);
  ctx.lineTo(canvas.width / 2, canvas.height);
  ctx.stroke();
  ctx.restore();

  // Desenhar Rastro da Bola
  ballTrail.forEach((pos, idx) => {
    const ratio = (idx + 1) / ballTrail.length;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, ball.radius * ratio * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0, 243, 255, ${ratio * 0.25})`;
    ctx.fill();
  });

  // Desenhar Raquetes com Brilho Neon
  drawNeonRect(player1);
  drawNeonRect(player2);

  // Desenhar Bola
  ctx.save();
  ctx.shadowBlur = 18;
  ctx.shadowColor = '#ffffff';
  ctx.fillStyle = ball.color;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Desenhar Partículas
  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawNeonRect(paddle) {
  ctx.save();
  ctx.shadowBlur = 18;
  ctx.shadowColor = paddle.color;
  ctx.fillStyle = paddle.color;
  ctx.beginPath();
  ctx.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 7);
  ctx.fill();
  ctx.restore();
}

// Loop Principal
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Eventos dos Botões de Interface
function setupOptionGroup(containerId, configKey, callback) {
  const buttons = document.querySelectorAll(`#${containerId} .option-btn`);
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const val = btn.dataset[configKey === 'winScore' ? 'points' : configKey === 'difficulty' ? 'diff' : 'mode'];
      config[configKey] = configKey === 'winScore' ? Number(val) : val;
      playTone(400, 'sine', 0.05, 0.1);
      if (callback) callback(config[configKey]);
    });
  });
}

setupOptionGroup('mode-select', 'mode', (mode) => {
  difficultyGroup.style.display = mode === '1p' ? 'flex' : 'none';
});
setupOptionGroup('diff-select', 'difficulty');
setupOptionGroup('points-select', 'winScore');

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', togglePause);

document.getElementById('back-menu-btn').addEventListener('click', goToMenu);
menuBtn.addEventListener('click', goToMenu);
pauseBtn.addEventListener('click', togglePause);

soundBtn.addEventListener('click', () => {
  config.soundEnabled = !config.soundEnabled;
  soundBtn.textContent = config.soundEnabled ? '🔊' : '🔇';
});

function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    pauseBtn.textContent = '▶️';
    setOverlay(pauseOverlay);
  } else if (gameState === 'paused') {
    gameState = 'playing';
    pauseBtn.textContent = '⏸️';
    setOverlay(null);
  }
}

function goToMenu() {
  gameState = 'menu';
  pauseBtn.textContent = '⏸️';
  setOverlay(startOverlay);
}

// Inicia o loop de renderização
requestAnimationFrame(gameLoop);