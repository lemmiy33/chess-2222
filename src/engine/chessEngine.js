import { Chess } from 'chess.js';

// Piece material values (centipawns)
const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Positional Piece-Square Tables (White's perspective, rank 8 -> rank 1)
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 27, 27, 10,  5,  5,
     0,  0,  0, 24, 24,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

export class ChessEngine {
  constructor() {
    this.chess = new Chess();
  }

  reset() {
    this.chess.reset();
  }

  getTurn() {
    return this.chess.turn(); // 'w' or 'b'
  }

  getBoard() {
    return this.chess.board(); // 8x8 array, row 0 = rank 8, col 0 = file a
  }

  getPieceAt(square) {
    return this.chess.get(square);
  }

  getLegalMoves(square) {
    return this.chess.moves({ square, verbose: true });
  }

  isPromotionMove(from, to) {
    const moves = this.chess.moves({ square: from, verbose: true });
    return moves.some((m) => m.to === to && m.promotion);
  }

  makeMove(from, to, promotion = 'q') {
    try {
      const move = this.chess.move({ from, to, promotion });
      return move;
    } catch {
      return null;
    }
  }

  undo() {
    return this.chess.undo();
  }

  getHistory() {
    return this.chess.history({ verbose: true });
  }

  inCheck() {
    return this.chess.inCheck();
  }

  isGameOver() {
    return this.chess.isGameOver();
  }

  getGameStatus() {
    if (this.chess.isCheckmate()) {
      const winner = this.chess.turn() === 'w' ? 'b' : 'w';
      return { over: true, type: 'checkmate', winner };
    }
    if (this.chess.isStalemate()) {
      return { over: true, type: 'stalemate', winner: null };
    }
    if (this.chess.isThreefoldRepetition()) {
      return { over: true, type: 'repetition', winner: null };
    }
    if (this.chess.isInsufficientMaterial()) {
      return { over: true, type: 'insufficient', winner: null };
    }
    if (this.chess.isDraw()) {
      return { over: true, type: 'draw', winner: null };
    }
    return {
      over: false,
      type: this.chess.inCheck() ? 'check' : 'playing',
      winner: null,
    };
  }

  findKingSquare(color) {
    const board = this.chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (cell && cell.type === 'k' && cell.color === color) {
          return cell.square;
        }
      }
    }
    return null;
  }

  getCapturedPieces() {
    const captured = { w: [], b: [] }; // w = white pieces captured by black, b = black pieces captured by white
    const history = this.chess.history({ verbose: true });
    for (const move of history) {
      if (move.captured) {
        const capturedColor = move.color === 'w' ? 'b' : 'w';
        captured[capturedColor].push(move.captured);
      }
    }
    const order = { q: 0, r: 1, b: 2, n: 3, p: 4 };
    captured.w.sort((a, b) => order[a] - order[b]);
    captured.b.sort((a, b) => order[a] - order[b]);
    return captured;
  }

  // Evaluate board from White's perspective (+ is good for White, - is good for Black)
  evaluateBoard() {
    if (this.chess.isCheckmate()) {
      return this.chess.turn() === 'w' ? -99999 : 99999;
    }
    if (this.chess.isDraw()) {
      return 0;
    }

    const board = this.chess.board();
    let total = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;

        const baseVal = PIECE_VALUES[piece.type];
        const table = PST[piece.type];
        const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
        const posVal = table[idx];

        if (piece.color === 'w') {
          total += baseVal + posVal;
        } else {
          total -= baseVal + posVal;
        }
      }
    }
    return total;
  }

  scoreMoveForOrdering(move) {
    let score = 0;
    if (move.captured) {
      score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
    }
    if (move.promotion) {
      score += PIECE_VALUES[move.promotion];
    }
    if (move.san.includes('+')) {
      score += 50;
    }
    return score;
  }

  minimax(depth, alpha, beta, maximizing) {
    if (depth === 0 || this.chess.isGameOver()) {
      return this.evaluateBoard();
    }

    const moves = this.chess.moves({ verbose: true });
    moves.sort((a, b) => this.scoreMoveForOrdering(b) - this.scoreMoveForOrdering(a));

    if (maximizing) {
      let maxEval = -Infinity;
      for (const move of moves) {
        this.chess.move(move);
        const evalScore = this.minimax(depth - 1, alpha, beta, false);
        this.chess.undo();
        if (evalScore > maxEval) maxEval = evalScore;
        if (evalScore > alpha) alpha = evalScore;
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of moves) {
        this.chess.move(move);
        const evalScore = this.minimax(depth - 1, alpha, beta, true);
        this.chess.undo();
        if (evalScore < minEval) minEval = evalScore;
        if (evalScore < beta) beta = evalScore;
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  /**
   * Compute best AI move for the current side to move.
   * difficulty: 'easy' | 'medium' | 'hard'
   */
  getBestMove(difficulty = 'medium') {
    const moves = this.chess.moves({ verbose: true });
    if (moves.length === 0) return null;

    if (difficulty === 'easy') {
      // 45% random move, 55% shallow tactical move
      if (Math.random() < 0.45) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
    }

    const depth = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1;
    const maximizing = this.chess.turn() === 'w';

    // Shuffle slightly for variety among equally scored moves
    for (let i = moves.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [moves[i], moves[j]] = [moves[j], moves[i]];
    }
    moves.sort((a, b) => this.scoreMoveForOrdering(b) - this.scoreMoveForOrdering(a));

    let bestMove = moves[0];
    let bestValue = maximizing ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;

    for (const move of moves) {
      this.chess.move(move);
      const val = this.minimax(depth - 1, alpha, beta, !maximizing);
      this.chess.undo();

      if (maximizing) {
        if (val > bestValue) {
          bestValue = val;
          bestMove = move;
        }
        alpha = Math.max(alpha, val);
      } else {
        if (val < bestValue) {
          bestValue = val;
          bestMove = move;
        }
        beta = Math.min(beta, val);
      }
    }

    return bestMove;
  }
}
