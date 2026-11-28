const API = "";

const boardEl  = document.getElementById("board");
const statusEl = document.getElementById("status");
const resetBtn = document.getElementById("reset-btn");

// Browser now owns the board state
let boardState = null;
let gameOver   = false;
let busy       = false;   // true while waiting for the server, so a double click can't send two moves

const MARKS = { 0: "", 1: "O", 2: "X" };
const NAMES = { 0: "empty", 1: "O, you", 2: "X, AI" };

// Build the 9 cells once. Each one is a real <button>, so it can be reached
// with Tab and pressed with Enter/Space — no extra keyboard code needed.
const cells = [];
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 3; col++) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell";
    cell.addEventListener("click", () => handleMove(row, col));
    boardEl.appendChild(cell);
    cells.push({ el: cell, row, col });
  }
}

// Update the existing cells instead of rebuilding them, so keyboard focus
// stays on the cell you just played.
function renderBoard(winCells = []) {
  for (const { el, row, col } of cells) {
    const value = boardState ? boardState[row][col] : 0;
    const isWin = winCells.some(([wr, wc]) => wr === row && wc === col);

    el.textContent = MARKS[value];
    el.classList.toggle("taken", value !== 0);
    el.classList.toggle("player", value === 1);
    el.classList.toggle("ai", value === 2);
    el.classList.toggle("win-cell", isWin);

    // aria-disabled (not disabled) keeps taken cells focusable, so screen reader
    // users can still move around the board and hear what's in each square
    const playable = value === 0 && !gameOver && boardState;
    el.setAttribute("aria-disabled", playable ? "false" : "true");
    el.setAttribute("aria-label",
      `Row ${row + 1}, column ${col + 1}: ${NAMES[value]}${isWin ? ", winning line" : ""}`);
  }
}

function getWinCells(board, player) {
  const b = board;
  for (let r = 0; r < 3; r++)
    if (b[r][0] === player && b[r][1] === player && b[r][2] === player)
      return [[r,0],[r,1],[r,2]];
  for (let c = 0; c < 3; c++)
    if (b[0][c] === player && b[1][c] === player && b[2][c] === player)
      return [[0,c],[1,c],[2,c]];
  if (b[0][0] === player && b[1][1] === player && b[2][2] === player)
    return [[0,0],[1,1],[2,2]];
  if (b[0][2] === player && b[1][1] === player && b[2][0] === player)
    return [[0,2],[1,1],[2,0]];
  return [];
}

function setBusy(value) {
  busy = value;
  boardEl.classList.toggle("is-busy", value);
}

async function handleMove(row, col) {
  if (busy || gameOver || !boardState || boardState[row][col] !== 0) return;
  setBusy(true);

  try {
    const response = await fetch(API + "/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Send the current board along with the move
      body: JSON.stringify({ board: boardState, row: row, col: col })
    });

    const data = await response.json();

    if (data.error) {
      console.log("Server error:", data.error);
      return;
    }

    // Update the browser's copy of the board
    boardState = data.board;

    if (data.game_over) {
      gameOver = true;
      const winnerPlayer = data.winner === 1 ? 1 : 2;
      const winCells = data.winner !== "draw" ? getWinCells(boardState, winnerPlayer) : [];
      renderBoard(winCells);

      if (data.winner === 1)       statusEl.textContent = "you win.";
      else if (data.winner === 2)  statusEl.textContent = "ai wins.";
      else                         statusEl.textContent = "draw.";
    } else {
      renderBoard();
      statusEl.textContent = "your turn";
    }
  } catch (err) {
    console.log("Network error:", err);
    statusEl.textContent = "couldn't reach the server. try again.";
  } finally {
    setBusy(false);
  }
}

async function handleReset() {
  setBusy(true);
  try {
    const response = await fetch(API + "/new");
    const data     = await response.json();
    boardState = data.board;
    gameOver   = false;
    renderBoard();
    statusEl.textContent = "your turn";
  } catch (err) {
    console.log("Network error:", err);
    statusEl.textContent = "couldn't reach the server. press new game to retry.";
  } finally {
    setBusy(false);
  }
}

// Draw the empty board straight away, then fetch a fresh one from the server
renderBoard();
handleReset();

resetBtn.addEventListener("click", handleReset);
