// Elements
const gameCanvas = document.getElementById('game-canvas');
const gameCtx = gameCanvas.getContext('2d');
const holdCanvas = document.getElementById('hold-canvas');
const holdCtx = holdCanvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

const scoreVal = document.getElementById('score-val');
const levelVal = document.getElementById('level-val');
const linesVal = document.getElementById('lines-val');

const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');

const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const headerPauseBtn = document.getElementById('pause-btn');
const soundBtn = document.getElementById('sound-btn');
const rankingBtn = document.getElementById('leaderboard-btn');

const finalScore = document.getElementById('final-score');
const finalLevel = document.getElementById('final-level');
const highScoreFormContainer = document.getElementById('high-score-form-container');
const highScoreForm = document.getElementById('high-score-form');
const playerNameInput = document.getElementById('player-name-input');

const leaderboardModal = document.getElementById('leaderboard-modal');
const leaderboardList = document.getElementById('leaderboard-list');
const closeLeaderboardBtn = document.getElementById('close-leaderboard-btn');
const viewLeaderboardBtnStart = document.getElementById('view-leaderboard-btn-start');
const viewLeaderboardBtnOver = document.getElementById('view-leaderboard-btn-over');

// Mobile Buttons
const mLeft = document.getElementById('m-left');
const mRight = document.getElementById('m-right');
const mDown = document.getElementById('m-down');
const mRotateCW = document.getElementById('m-rotate-cw');
const mRotateCCW = document.getElementById('m-rotate-ccw');
const mHold = document.getElementById('m-hold');
const mDrop = document.getElementById('m-drop');

// Constants
const COLS = 10;
const ROWS = 20;
let BLOCK_SIZE = gameCanvas.width / COLS;

const SHAPES = {
  'I': [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  'O': [
    [2, 2],
    [2, 2]
  ],
  'T': [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0]
  ],
  'S': [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0]
  ],
  'Z': [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0]
  ],
  'J': [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0]
  ],
  'L': [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0]
  ]
};

const COLORS = [
  null,
  '#00f3ff', // I (Cyan)
  '#ffea00', // O (Yellow)
  '#9d00ff', // T (Purple)
  '#39ff14', // S (Green)
  '#ff003c', // Z (Red)
  '#ff7300', // J (Orange)
  '#ff007f'  // L (Pink)
];

// Particle Class
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 8;
    this.vy = (Math.random() - 0.5) * 8 - 2;
    this.alpha = 1;
    this.decay = 0.015 + Math.random() * 0.02;
    this.color = color;
    this.size = 2 + Math.random() * 4;
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.12; // Gravity
    this.alpha -= this.decay;
  }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 5;
    ctx.shadowColor = this.color;
    ctx.fillRect(this.x, this.y, this.size, this.size);
    ctx.restore();
  }
}

// Game State Variables
let board = createMatrix(COLS, ROWS);
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let isPaused = false;
let isGameStarted = false;
let soundEnabled = true;

let currentPiece = null;
let nextPiece = null;
let holdPiece = null;
let canHold = true;

let dropCounter = 0;
let lastTime = 0;
let gameSpeed = 800; // ms per step
let lockDelayCounter = 0;
const LOCK_DELAY = 500; // 500ms delay to shift piece at bottom
let isLocking = false;

// Line clearing animation queue
let lineClearAnimationRows = [];
let lineClearTimer = 0;
const LINE_CLEAR_DELAY = 250; // ms

// Audio Initializer gesture trigger
let audioInitialized = false;

// Keyboard Repeat Control (DAS - Delayed Auto Shift)
let keysPressed = {};
let dasTimers = {};
const DAS_DELAY = 180; // ms
const ARR_DELAY = 45; // Auto Repeat Rate in ms

// Particle Container
let particles = [];

// Leaderboard Database Initializer
const DEFAULT_LEADERBOARD = [
  { name: "NEO", score: 10000 },
  { name: "TRINITY", score: 8000 },
  { name: "MORPHEUS", score: 6000 },
  { name: "AGENT", score: 4000 },
  { name: "CYPHER", score: 2000 }
];

function getLeaderboard() {
  const local = localStorage.getItem('neon_tetris_high_scores');
  if (!local) {
    localStorage.setItem('neon_tetris_high_scores', JSON.stringify(DEFAULT_LEADERBOARD));
    return DEFAULT_LEADERBOARD;
  }
  return JSON.parse(local);
}

function saveHighScore(name, newScore) {
  const list = getLeaderboard();
  list.push({ name: name.toUpperCase(), score: newScore });
  list.sort((a, b) => b.score - a.score);
  const top10 = list.slice(0, 10);
  localStorage.setItem('neon_tetris_high_scores', JSON.stringify(top10));
}

function isHighScoreEligible(newScore) {
  if (newScore <= 0) return false;
  const list = getLeaderboard();
  if (list.length < 10) return true;
  return newScore > list[list.length - 1].score;
}

function updateLeaderboardView() {
  const list = getLeaderboard();
  leaderboardList.innerHTML = '';
  list.forEach((item, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="leader-rank">${index + 1}</td>
      <td class="leader-name">${item.name}</td>
      <td class="leader-score">${item.score.toLocaleString()}</td>
    `;
    leaderboardList.appendChild(row);
  });
}

// Grid generation helper
function createMatrix(w, h) {
  const matrix = [];
  while (h--) {
    matrix.push(new Array(w).fill(0));
  }
  return matrix;
}

// Random bag generator for Tetrominos (7-bag system ensures fair randomness)
let pieceBag = [];
function getNextPieceType() {
  if (pieceBag.length === 0) {
    pieceBag = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    // Shuffle the bag
    for (let i = pieceBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieceBag[i], pieceBag[j]] = [pieceBag[j], pieceBag[i]];
    }
  }
  return pieceBag.pop();
}

function createPiece(type) {
  return {
    matrix: JSON.parse(JSON.stringify(SHAPES[type])),
    pos: { x: 0, y: 0 },
    type: type,
    color: COLORS[Object.keys(SHAPES).indexOf(type) + 1]
  };
}

function spawnPiece() {
  if (!nextPiece) {
    nextPiece = createPiece(getNextPieceType());
  }
  
  currentPiece = nextPiece;
  nextPiece = createPiece(getNextPieceType());
  
  // Set position centered at top
  currentPiece.pos.x = Math.floor((COLS - currentPiece.matrix[0].length) / 2);
  currentPiece.pos.y = currentPiece.type === 'I' ? -1 : 0;
  
  // Check collision immediately on spawn
  if (collide(board, currentPiece)) {
    // Game Over
    gameOver = true;
    isPaused = false;
    headerPauseBtn.disabled = true;
    soundManager.stopBGM();
    soundManager.playGameOver();
    
    // Display stats on GameOver Overlay
    finalScore.innerText = score.toLocaleString();
    finalLevel.innerText = level;
    
    if (isHighScoreEligible(score)) {
      highScoreFormContainer.classList.remove('hidden');
      playerNameInput.value = '';
      playerNameInput.focus();
    } else {
      highScoreFormContainer.classList.add('hidden');
    }
    
    gameoverScreen.classList.add('active');
  }
  
  canHold = true;
  isLocking = false;
  lockDelayCounter = 0;
  
  // Update panels
  drawPiecePreview(nextCtx, nextCanvas, nextPiece.matrix, nextPiece.color);
  drawPiecePreview(holdCtx, holdCanvas, holdPiece ? holdPiece.matrix : null, holdPiece ? holdPiece.color : '#555');
}

// Grid collision check
function collide(board, piece) {
  const m = piece.matrix;
  const o = piece.pos;
  for (let r = 0; r < m.length; ++r) {
    for (let c = 0; c < m[r].length; ++c) {
      if (m[r][c] !== 0) {
        const boardY = r + o.y;
        const boardX = c + o.x;
        
        // Check boundary limits
        if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
          return true;
        }
        // Check occupied space (ignoring area above screen)
        if (boardY >= 0 && board[boardY][boardX] !== 0) {
          return true;
        }
      }
    }
  }
  return false;
}

// Copy piece shape to board
function merge(board, piece) {
  piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        const targetY = y + piece.pos.y;
        // Avoid writing out of bounds above the board
        if (targetY >= 0) {
          board[targetY][x + piece.pos.x] = value;
        }
      }
    });
  });
}

// Piece Rotation with Wall Kicks solver
function rotate(matrix, dir) {
  // Transpose
  for (let y = 0; y < matrix.length; ++y) {
    for (let x = 0; x < y; ++x) {
      [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
    }
  }
  // Reverse columns/rows
  if (dir > 0) {
    matrix.forEach(row => row.reverse());
  } else {
    matrix.reverse();
  }
}

function playerRotate(dir) {
  if (gameOver || isPaused || !isGameStarted) return;
  
  const originalPos = { x: currentPiece.pos.x, y: currentPiece.pos.y };
  rotate(currentPiece.matrix, dir);
  
  // Try wall kicks (offset positions to resolve collision)
  const kicks = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [0, 1]
  ];
  
  let success = false;
  for (let i = 0; i < kicks.length; i++) {
    currentPiece.pos.x = originalPos.x + kicks[i][0];
    currentPiece.pos.y = originalPos.y + kicks[i][1];
    
    if (!collide(board, currentPiece)) {
      success = true;
      break;
    }
  }
  
  if (success) {
    soundManager.playRotate();
    // If it was locking, reset lock delay to give player more time
    if (isLocking) {
      lockDelayCounter = 0;
    }
  } else {
    // Revert rotation
    rotate(currentPiece.matrix, -dir);
    currentPiece.pos.x = originalPos.x;
    currentPiece.pos.y = originalPos.y;
  }
}

// Side Movements
function playerMove(dir) {
  if (gameOver || isPaused || !isGameStarted) return;
  currentPiece.pos.x += dir;
  if (collide(board, currentPiece)) {
    currentPiece.pos.x -= dir;
  } else {
    soundManager.playMove();
    if (isLocking) {
      lockDelayCounter = 0; // reset lock delay on successful move
    }
  }
}

// Soft Drop
function playerDrop() {
  if (gameOver || isPaused || !isGameStarted) return;
  currentPiece.pos.y++;
  
  if (collide(board, currentPiece)) {
    currentPiece.pos.y--;
    
    // Bottom collision reached. Use lock delay.
    if (!isLocking) {
      isLocking = true;
      lockDelayCounter = 0;
    }
    return true; // Collided
  }
  
  score += 1; // 1 point per cell dropped softly
  updateScoreboard();
  dropCounter = 0;
  return false; // Did not collide
}

// Hard Drop
function playerHardDrop() {
  if (gameOver || isPaused || !isGameStarted) return;
  let dist = 0;
  while (!collide(board, currentPiece)) {
    currentPiece.pos.y++;
    dist++;
  }
  currentPiece.pos.y--;
  dist--;
  
  score += dist * 2; // 2 points per cell hard dropped
  updateScoreboard();
  
  soundManager.playDrop();
  lockPiece();
}

// Lock Piece to grid and check lines
function lockPiece() {
  merge(board, currentPiece);
  checkLineClears();
  spawnPiece();
}

// Hold system
function playerHold() {
  if (gameOver || isPaused || !isGameStarted || !canHold) return;
  
  soundManager.playRotate(); // hold audio feedback
  canHold = false; // 홀드는 한 턴에 한 번만 가능 (첫 홀드 포함)
  
  if (!holdPiece) {
    holdPiece = createPiece(currentPiece.type);
    spawnPiece();
    canHold = false; // spawnPiece가 canHold을 true로 리셋하므로 다시 false로 설정
  } else {
    const temp = holdPiece;
    holdPiece = createPiece(currentPiece.type);
    currentPiece = temp;
    currentPiece.pos.x = Math.floor((COLS - currentPiece.matrix[0].length) / 2);
    currentPiece.pos.y = currentPiece.type === 'I' ? -1 : 0;
    
    if (collide(board, currentPiece)) {
      // Hold causes immediate block out
      gameOver = true;
      soundManager.stopBGM();
      soundManager.playGameOver();
      
      finalScore.innerText = score.toLocaleString();
      finalLevel.innerText = level;
      
      if (isHighScoreEligible(score)) {
        highScoreFormContainer.classList.remove('hidden');
        playerNameInput.value = '';
        playerNameInput.focus();
      } else {
        highScoreFormContainer.classList.add('hidden');
      }
      gameoverScreen.classList.add('active');
    }
    
    isLocking = false;
    lockDelayCounter = 0;
    
    // Draw previews
    drawPiecePreview(holdCtx, holdCanvas, holdPiece.matrix, holdPiece.color);
  }
}

// Line clears
function checkLineClears() {
  let linesClearedThisTurn = [];
  
  // Scan bottom to top
  outer: for (let y = ROWS - 1; y >= 0; --y) {
    for (let x = 0; x < COLS; ++x) {
      if (board[y][x] === 0) {
        continue outer;
      }
    }
    linesClearedThisTurn.push(y);
  }
  
  if (linesClearedThisTurn.length > 0) {
    // Add score depending on lines count & level
    const basePoints = [0, 100, 300, 500, 800]; // single, double, triple, tetris
    const points = basePoints[linesClearedThisTurn.length] * level;
    score += points;
    lines += linesClearedThisTurn.length;
    
    // Level up logic (every 10 lines)
    const nextLvl = Math.floor(lines / 10) + 1;
    if (nextLvl > level) {
      level = nextLvl;
      // Adjust gravity speed (minimum speed 60ms)
      gameSpeed = Math.max(800 - (level - 1) * 75, 60);
      soundManager.playLevelUp();
    } else {
      soundManager.playLineClear(linesClearedThisTurn.length);
    }
    
    // Trigger clear animation variables
    lineClearAnimationRows = linesClearedThisTurn;
    lineClearTimer = LINE_CLEAR_DELAY;
    
    // Create line clear explosive particles
    linesClearedThisTurn.forEach(y => {
      for (let x = 0; x < COLS; x++) {
        const colorVal = board[y][x];
        const color = COLORS[colorVal] || '#fff';
        const px = x * BLOCK_SIZE + BLOCK_SIZE / 2;
        const py = y * BLOCK_SIZE + BLOCK_SIZE / 2;
        
        // Spawn 4 particles per grid block
        for (let i = 0; i < 4; i++) {
          particles.push(new Particle(px, py, color));
        }
      }
    });
    
    updateScoreboard();
  }
}

function processLineCollapse() {
  // Sort in descending order (bottom rows first to prevent index shift problems)
  lineClearAnimationRows.sort((a, b) => b - a);
  
  lineClearAnimationRows.forEach(y => {
    // Remove the row
    board.splice(y, 1);
    // Insert new empty row at top
    board.unshift(new Array(COLS).fill(0));
  });
  
  lineClearAnimationRows = [];
}

// Display updater
function updateScoreboard() {
  scoreVal.innerText = score.toString().padStart(6, '0');
  levelVal.innerText = level;
  linesVal.innerText = lines;
}

// Ghost Piece projection calculator
function getGhostPosition() {
  const ghost = {
    matrix: currentPiece.matrix,
    pos: { x: currentPiece.pos.x, y: currentPiece.pos.y }
  };
  while (!collide(board, ghost)) {
    ghost.pos.y++;
  }
  ghost.pos.y--;
  return ghost.pos.y;
}

// Graphics Render System
function draw() {
  // 1. Draw Main Canvas background
  gameCtx.fillStyle = '#06020c';
  gameCtx.fillRect(0, 0, gameCanvas.width, gameCanvas.height);
  
  // 2. Draw static Grid line overlays
  gameCtx.strokeStyle = 'rgba(157, 0, 255, 0.08)';
  gameCtx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    gameCtx.beginPath();
    gameCtx.moveTo(x * BLOCK_SIZE, 0);
    gameCtx.lineTo(x * BLOCK_SIZE, gameCanvas.height);
    gameCtx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    gameCtx.beginPath();
    gameCtx.moveTo(0, y * BLOCK_SIZE);
    gameCtx.lineTo(gameCanvas.width, y * BLOCK_SIZE);
    gameCtx.stroke();
  }

  // 3. Draw static locked Board Blocks
  board.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        // If row is in clear animation, flash it white
        if (lineClearAnimationRows.includes(y)) {
          drawBlock(gameCtx, x, y, '#ffffff');
        } else {
          drawBlock(gameCtx, x, y, COLORS[value]);
        }
      }
    });
  });

  // 4. Draw active moving and ghost pieces
  if (currentPiece && !gameOver && isGameStarted && lineClearAnimationRows.length === 0) {
    // Draw Ghost Piece projection first
    const ghostY = getGhostPosition();
    if (ghostY > currentPiece.pos.y) {
      currentPiece.matrix.forEach((row, y) => {
        row.forEach((val, x) => {
          if (val !== 0) {
            drawBlock(gameCtx, x + currentPiece.pos.x, y + ghostY, currentPiece.color, true);
          }
        });
      });
    }
    
    // Draw Active Piece
    currentPiece.matrix.forEach((row, y) => {
      row.forEach((val, x) => {
        if (val !== 0) {
          // Avoid rendering above screen
          if (y + currentPiece.pos.y >= 0) {
            drawBlock(gameCtx, x + currentPiece.pos.x, y + currentPiece.pos.y, currentPiece.color);
          }
        }
      });
    });
  }

  // 5. Draw Particles (역순 루프로 splice 인덱스 시프트 방지)
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw(gameCtx);
    if (particles[i].alpha <= 0) {
      particles.splice(i, 1);
    }
  }
}

// Helper to draw single blocks
function drawBlock(ctx, x, y, color, isGhost = false) {
  const pad = 2;
  const rx = x * BLOCK_SIZE + pad;
  const ry = y * BLOCK_SIZE + pad;
  const size = BLOCK_SIZE - pad * 2;
  
  ctx.save();
  if (isGhost) {
    // Stroke outline
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(rx, ry, size, size);
    
    // Faint inner fill
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(rx, ry, size, size);
  } else {
    // Neon neon fill
    ctx.fillStyle = color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = color;
    ctx.fillRect(rx, ry, size, size);
    
    // Inner shiny reflection bar for arcade bezel depth
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(rx + 1.5, ry + 1.5, size - 3, 2);
    ctx.fillRect(rx + 1.5, ry + 3.5, 2, size - 5);
  }
  ctx.restore();
}

// Centered shapes helper for preview canvasses
function drawPiecePreview(ctx, canvas, pieceMatrix, color) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!pieceMatrix) return;
  
  const rows = pieceMatrix.length;
  const cols = pieceMatrix[0].length;
  
  let minRow = rows, maxRow = -1, minCol = cols, maxCol = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (pieceMatrix[r][c] !== 0) {
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
      }
    }
  }
  
  if (maxRow === -1) return;
  
  const pW = (maxCol - minCol + 1);
  const pH = (maxRow - minRow + 1);
  
  const boxSize = 16;
  const startX = (canvas.width - pW * boxSize) / 2 - minCol * boxSize;
  const startY = (canvas.height - pH * boxSize) / 2 - minRow * boxSize;
  
  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (pieceMatrix[r][c] !== 0) {
        const rx = startX + c * boxSize + 1;
        const ry = startY + r * boxSize + 1;
        const size = boxSize - 2;
        
        ctx.fillStyle = color;
        ctx.shadowBlur = 6;
        ctx.shadowColor = color;
        ctx.fillRect(rx, ry, size, size);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(rx + 1, ry + 1, size - 2, 2.5);
      }
    }
  }
  ctx.restore();
}

// Game Loop
function update(time = 0) {
  const deltaTime = time - lastTime;
  lastTime = time;
  
  if (isGameStarted && !isPaused && !gameOver) {
    // If waiting for line clear animations to finish
    if (lineClearTimer > 0) {
      lineClearTimer -= deltaTime;
      if (lineClearTimer <= 0) {
        processLineCollapse();
      }
    } else {
      // Normal gravity drop sequence
      dropCounter += deltaTime;
      if (dropCounter >= gameSpeed) {
        playerDrop();
        dropCounter = 0;
      }
      
      // Lock delay calculator
      if (isLocking) {
        lockDelayCounter += deltaTime;
        if (lockDelayCounter >= LOCK_DELAY) {
          // Double check if piece is still colliding before locking
          currentPiece.pos.y++;
          const collides = collide(board, currentPiece);
          currentPiece.pos.y--;
          
          if (collides) {
            soundManager.playDrop();
            lockPiece();
          } else {
            isLocking = false;
          }
        }
      }
    }
    
    // Process input buffers (DAS)
    handleContinuousMovement(deltaTime);
  }
  
  draw();
  requestAnimationFrame(update);
}

// Handle Keyboard inputs with smooth repeating DAS/ARR
function handleContinuousMovement(dt) {
  const now = performance.now();
  
  // Left key repeat (DAS 타이머 존재 여부 방어 체크)
  if ((keysPressed['ArrowLeft'] || keysPressed['a'] || keysPressed['A']) && dasTimers['left']) {
    const elapsed = now - dasTimers['left'].start;
    if (elapsed > DAS_DELAY) {
      if (now - dasTimers['left'].lastRepeat > ARR_DELAY) {
        playerMove(-1);
        dasTimers['left'].lastRepeat = now;
      }
    }
  }
  
  // Right key repeat
  if ((keysPressed['ArrowRight'] || keysPressed['d'] || keysPressed['D']) && dasTimers['right']) {
    const elapsed = now - dasTimers['right'].start;
    if (elapsed > DAS_DELAY) {
      if (now - dasTimers['right'].lastRepeat > ARR_DELAY) {
        playerMove(1);
        dasTimers['right'].lastRepeat = now;
      }
    }
  }

  // Down key (Soft drop) repeat
  if ((keysPressed['ArrowDown'] || keysPressed['s'] || keysPressed['S']) && dasTimers['down']) {
    if (now - dasTimers['down'].lastRepeat > ARR_DELAY) {
      playerDrop();
      dasTimers['down'].lastRepeat = now;
    }
  }
}

// Start Game flow
function resetGame() {
  board = createMatrix(COLS, ROWS);
  score = 0;
  level = 1;
  lines = 0;
  gameOver = false;
  isPaused = false;
  isGameStarted = true;
  dropCounter = 0;
  gameSpeed = 800;
  holdPiece = null;
  nextPiece = null;
  pieceBag = []; // 새 게임 시작 시 7-bag 초기화
  particles = [];
  
  updateScoreboard();
  
  // Setup interface buttons
  headerPauseBtn.innerText = "PAUSE";
  headerPauseBtn.disabled = false;
  
  // Close active screen overlays
  startScreen.classList.remove('active');
  pauseScreen.classList.remove('active');
  gameoverScreen.classList.remove('active');
  
  // Initialize synthesizers
  soundManager.init();
  if (soundEnabled) {
    soundManager.startBGM();
  }
  
  spawnPiece();
}

function togglePause() {
  if (!isGameStarted || gameOver) return;
  
  isPaused = !isPaused;
  if (isPaused) {
    pauseScreen.classList.add('active');
    headerPauseBtn.innerText = "RESUME";
    soundManager.stopBGM();
  } else {
    pauseScreen.classList.remove('active');
    headerPauseBtn.innerText = "PAUSE";
    if (soundEnabled) {
      soundManager.startBGM();
    }
  }
}

// Audio Toggle Button
function toggleMute() {
  soundEnabled = !soundEnabled;
  soundManager.setMute(!soundEnabled);
  soundBtn.innerText = `SOUND: ${soundEnabled ? 'ON' : 'OFF'}`;
}

// Window sizing resize adapter
function resizeCanvas() {
  BLOCK_SIZE = gameCanvas.width / COLS;
  draw();
}

// Setup Event listeners
window.addEventListener('resize', resizeCanvas);

// Keyboard bindings
window.addEventListener('keydown', e => {
  // Prevent browser default scroll for game control keys
  const preventKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'p', 'P', 'Escape', 'z', 'Z', 'c', 'C', 'Shift'];
  if (preventKeys.includes(e.key)) {
    e.preventDefault();
  }
  
  if (gameOver || isPaused || !isGameStarted) {
    // Quick handle pause triggers
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && isGameStarted && !gameOver) {
      togglePause();
    }
    return;
  }
  
  const key = e.key.toLowerCase();
  
  // Keypress triggers (one time actions)
  if (!keysPressed[e.key]) {
    keysPressed[e.key] = true;
    
    if (e.key === 'ArrowUp' || key === 'w') {
      playerRotate(1);
    } else if (key === 'z') {
      playerRotate(-1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      playerHardDrop();
    } else if (key === 'c' || e.key === 'Shift') {
      playerHold();
    } else if (e.key === 'p' || e.key === 'Escape') {
      togglePause();
    }
    
    // Set timers for DAS key repeats
    if (e.key === 'ArrowLeft' || key === 'a') {
      playerMove(-1);
      dasTimers['left'] = { start: performance.now(), lastRepeat: performance.now() };
    } else if (e.key === 'ArrowRight' || key === 'd') {
      playerMove(1);
      dasTimers['right'] = { start: performance.now(), lastRepeat: performance.now() };
    } else if (e.key === 'ArrowDown' || key === 's') {
      playerDrop();
      dasTimers['down'] = { start: performance.now(), lastRepeat: performance.now() };
    }
  }
});

window.addEventListener('keyup', e => {
  keysPressed[e.key] = false;
});

// Virtual Gamepad Tap Bindings (Mobile optimization)
function bindMobileBtn(btn, action) {
  if (!btn) return;
  
  // Handle touch events cleanly
  btn.addEventListener('touchstart', e => {
    e.preventDefault();
    if (!audioInitialized) {
      soundManager.init();
      audioInitialized = true;
    }
    action();
  });
  
  // Fallback for mouse click debugging on dev screen
  btn.addEventListener('mousedown', e => {
    e.preventDefault();
    if (!audioInitialized) {
      soundManager.init();
      audioInitialized = true;
    }
    action();
  });
}

// Continuous mobile move buttons (simulate DAS behavior)
let mobileMoveInterval = null;
function startMobileMove(dir) {
  playerMove(dir);
  clearInterval(mobileMoveInterval);
  mobileMoveInterval = setInterval(() => {
    playerMove(dir);
  }, 100);
}
function stopMobileMove() {
  clearInterval(mobileMoveInterval);
}

mLeft.addEventListener('touchstart', e => { e.preventDefault(); startMobileMove(-1); });
mLeft.addEventListener('mousedown', e => { e.preventDefault(); startMobileMove(-1); });
mLeft.addEventListener('touchend', stopMobileMove);
mLeft.addEventListener('mouseup', stopMobileMove);
mLeft.addEventListener('mouseleave', stopMobileMove);

mRight.addEventListener('touchstart', e => { e.preventDefault(); startMobileMove(1); });
mRight.addEventListener('mousedown', e => { e.preventDefault(); startMobileMove(1); });
mRight.addEventListener('touchend', stopMobileMove);
mRight.addEventListener('mouseup', stopMobileMove);
mRight.addEventListener('mouseleave', stopMobileMove);

// Other mobile controls
bindMobileBtn(mDown, () => playerDrop());
bindMobileBtn(mRotateCW, () => playerRotate(1));
bindMobileBtn(mRotateCCW, () => playerRotate(-1));
bindMobileBtn(mHold, () => playerHold());
bindMobileBtn(mDrop, () => playerHardDrop());

// Overlay/Modal Dialog Actions
startBtn.addEventListener('click', () => {
  soundManager.init();
  resetGame();
});

resumeBtn.addEventListener('click', togglePause);
restartBtn.addEventListener('click', resetGame);
headerPauseBtn.addEventListener('click', togglePause);
soundBtn.addEventListener('click', toggleMute);

rankingBtn.addEventListener('click', () => {
  updateLeaderboardView();
  leaderboardModal.classList.add('active');
});

closeLeaderboardBtn.addEventListener('click', () => {
  leaderboardModal.classList.remove('active');
});

viewLeaderboardBtnStart.addEventListener('click', () => {
  updateLeaderboardView();
  leaderboardModal.classList.add('active');
});

viewLeaderboardBtnOver.addEventListener('click', () => {
  updateLeaderboardView();
  leaderboardModal.classList.add('active');
});

// High score record submission
highScoreForm.addEventListener('submit', () => {
  const name = playerNameInput.value.trim();
  if (name) {
    saveHighScore(name, score);
    highScoreFormContainer.classList.add('hidden');
    updateLeaderboardView();
    leaderboardModal.classList.add('active');
  }
});

// Initial Setup
updateScoreboard();
draw();
requestAnimationFrame(update);
updateLeaderboardView();
