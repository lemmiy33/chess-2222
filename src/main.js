import './styles/main.css';
import { ChessEngine } from './engine/chessEngine.js';
import { TronScene } from './scene/tronScene.js';
import { COLOR_THEMES } from './scene/pieceFactory.js';
import { SynthAudio } from './audio/synthAudio.js';

const PIECE_UNICODE = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
  k: '♚',
};

const THEME_KEYS = ['tron', 'cyber', 'grid'];
const DIFF_KEYS = ['easy', 'medium', 'hard'];
const DIFF_LABELS = { easy: 'EASY', medium: 'MED', hard: 'HARD' };

const SETTINGS_STORAGE_KEY = 'chess2222_studio_settings_v1';
const DEFAULT_SETTINGS = {
  bloom: 0.34,
  pieceGlow: 1.05,
  sparks: 100,
  duelSpeed: 1.0,
  duelEnabled: true,
  duelCamera: true,
  shakeEnabled: true,
  dustEnabled: true,
  hudOpacity: 72,
  uiScale: 100,
  showLog: true,
  showCaptured: true,
  showHint: true,
  colorW: null,
  colorB: null,
};

class Chess2222App {
  constructor() {
    this.engine = new ChessEngine();
    this.audio = new SynthAudio();

    this.mode = 'ai'; // 'ai' | 'pvp'
    this.difficulty = 'medium';
    this.themeKey = 'tron';
    this.flipped = false;

    this.selectedSquare = null;
    this.legalMoves = [];
    this.pendingPromotion = null;
    this.isBusy = false; // true during move animation or AI thinking

    const container = document.getElementById('canvas-container');
    this.scene = new TronScene(container, {
      onSquareClick: (sq) => this.handleSquareClick(sq),
    });

    this.scene.syncBoard(this.engine.getBoard());
    this.settings = this._loadSettings();
    this._bindUI();
    this._bindSettingsDrawer();
    this._applyThemeCss();
    this._applyAllSettings();
    this._updateHud();
  }

  _bindUI() {
    // Splash screen segmented controls
    this._bindSegmented('splash-mode', (val) => {
      this.mode = val;
      document.getElementById('splash-diff-group').style.opacity = val === 'ai' ? '1' : '0.35';
      this.audio.playUiClick();
    });
    this._bindSegmented('splash-diff', (val) => {
      this.difficulty = val;
      this.audio.playUiClick();
    });
    this._bindSegmented('splash-theme', (val) => {
      this.setTheme(val);
      this.audio.playUiClick();
    });

    document.getElementById('btn-enter-grid').addEventListener('click', () => {
      this.audio.ensureContext();
      this.audio.playVictory();
      document.getElementById('splash-overlay').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      this.scene.setCameraPreset('arena');
      this._updateHud();
    });

    // Top HUD controls
    document.getElementById('btn-mode').addEventListener('click', () => {
      this.audio.playUiClick();
      this.mode = this.mode === 'ai' ? 'pvp' : 'ai';
      this.resetGame();
    });

    document.getElementById('btn-diff').addEventListener('click', () => {
      this.audio.playUiClick();
      const idx = (DIFF_KEYS.indexOf(this.difficulty) + 1) % DIFF_KEYS.length;
      this.difficulty = DIFF_KEYS[idx];
      this._updateHud();
    });

    document.getElementById('btn-theme').addEventListener('click', () => {
      this.audio.playUiClick();
      const idx = (THEME_KEYS.indexOf(this.themeKey) + 1) % THEME_KEYS.length;
      this.setTheme(THEME_KEYS[idx]);
    });

    document.getElementById('btn-sfx').addEventListener('click', (e) => {
      const on = this.audio.toggleSfx();
      e.currentTarget.textContent = on ? 'SFX ON' : 'SFX OFF';
      e.currentTarget.classList.toggle('active', on);
      if (on) this.audio.playUiClick();
    });

    document.getElementById('btn-music').addEventListener('click', (e) => {
      this.audio.ensureContext();
      const on = this.audio.toggleMusic();
      e.currentTarget.textContent = on ? 'SYNTH ON' : 'SYNTH OFF';
      e.currentTarget.classList.toggle('active', on);
      this.audio.playUiClick();
    });

    document.getElementById('btn-undo').addEventListener('click', () => {
      if (this.isBusy) return;
      this.audio.playUiClick();
      this.undoMove();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      if (this.isBusy) return;
      this.audio.playUiClick();
      this.resetGame();
    });

    document.getElementById('btn-rematch').addEventListener('click', () => {
      this.audio.playUiClick();
      document.getElementById('gameover-modal').classList.add('hidden');
      this.resetGame();
    });

    // Camera buttons
    document.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        const cam = btn.dataset.cam;
        if (cam === 'flip') {
          this.flipped = !this.flipped;
          this.scene.setCameraPreset(this.flipped ? 'black' : 'arena');
          return;
        }
        document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.flipped = false;
        this.scene.setCameraPreset(cam);
      });
    });

    // Pawn promotion modal
    document.querySelectorAll('.promo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.pendingPromotion) return;
        const { from, to } = this.pendingPromotion;
        this.pendingPromotion = null;
        document.getElementById('promo-modal').classList.add('hidden');
        this.executeMove(from, to, btn.dataset.piece);
      });
    });
  }

  _bindSegmented(id, onChange) {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onChange(btn.dataset.val);
      });
    });
  }

  setTheme(themeKey) {
    this.themeKey = themeKey;
    this.settings.colorW = null;
    this.settings.colorB = null;
    this._saveSettings();
    this.scene.setTheme(themeKey);
    this._applyThemeCss();
    this._syncSettingsInputs();
    this._updateHud();
  }

  _applyThemeCss() {
    const theme = COLOR_THEMES[this.themeKey];
    const root = document.documentElement;
    const wCss = this.settings?.colorW || theme.w.css;
    const bCss = this.settings?.colorB || theme.b.css;
    root.style.setProperty('--neon-w', wCss);
    root.style.setProperty('--neon-b', bCss);
    document.getElementById('cap-w-label').textContent = theme.w.label;
    document.getElementById('cap-b-label').textContent = theme.b.label;
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_SETTINGS };
  }

  _saveSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  _bindSettingsDrawer() {
    const drawer = document.getElementById('settings-drawer');
    const btnOpen = document.getElementById('btn-settings');
    const btnClose = document.getElementById('btn-close-settings');

    const toggleDrawer = () => {
      this.audio.playUiClick();
      const hidden = drawer.classList.toggle('hidden');
      btnOpen.classList.toggle('active', !hidden);
    };

    btnOpen.addEventListener('click', toggleDrawer);
    btnClose.addEventListener('click', () => {
      this.audio.playUiClick();
      drawer.classList.add('hidden');
      btnOpen.classList.remove('active');
    });

    // Tab switching
    drawer.querySelectorAll('.drawer-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.audio.playUiClick();
        drawer.querySelectorAll('.drawer-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        document.getElementById('tab-vfx').classList.toggle('hidden', target !== 'vfx');
        document.getElementById('tab-ui').classList.toggle('hidden', target !== 'ui');
      });
    });

    const bindRange = (id, key, parseFn = parseFloat) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        this.settings[key] = parseFn(el.value);
        this._applyAllSettings();
        this._saveSettings();
      });
    };

    const bindCheck = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('change', () => {
        this.audio.playUiClick();
        this.settings[key] = el.checked;
        this._applyAllSettings();
        this._saveSettings();
      });
    };

    bindRange('opt-bloom', 'bloom', parseFloat);
    bindRange('opt-piece-glow', 'pieceGlow', parseFloat);
    bindRange('opt-sparks', 'sparks', parseInt);
    bindRange('opt-duel-speed', 'duelSpeed', parseFloat);
    bindCheck('opt-duel-enabled', 'duelEnabled');
    bindCheck('opt-duel-cam', 'duelCamera');
    bindCheck('opt-shake', 'shakeEnabled');
    bindCheck('opt-dust', 'dustEnabled');

    bindRange('opt-hud-opacity', 'hudOpacity', parseInt);
    bindRange('opt-ui-scale', 'uiScale', parseInt);
    bindCheck('opt-show-log', 'showLog');
    bindCheck('opt-show-captured', 'showCaptured');
    bindCheck('opt-show-hint', 'showHint');

    // Custom team neon color pickers
    document.getElementById('opt-color-w').addEventListener('input', (e) => {
      this.settings.colorW = e.target.value;
      this._applyAllSettings();
      this._saveSettings();
    });
    document.getElementById('opt-color-b').addEventListener('input', (e) => {
      this.settings.colorB = e.target.value;
      this._applyAllSettings();
      this._saveSettings();
    });

    document.getElementById('btn-reset-settings').addEventListener('click', () => {
      this.audio.playUiClick();
      this.settings = { ...DEFAULT_SETTINGS };
      this._saveSettings();
      this.scene.setTheme(this.themeKey);
      this._applyAllSettings();
    });
  }

  _syncSettingsInputs() {
    const s = this.settings;
    const theme = COLOR_THEMES[this.themeKey];
    document.getElementById('opt-bloom').value = s.bloom;
    document.getElementById('val-bloom').textContent = s.bloom.toFixed(2);

    document.getElementById('opt-piece-glow').value = s.pieceGlow;
    document.getElementById('val-piece-glow').textContent = s.pieceGlow.toFixed(2);

    document.getElementById('opt-sparks').value = s.sparks;
    document.getElementById('val-sparks').textContent = `${s.sparks}%`;

    document.getElementById('opt-duel-speed').value = s.duelSpeed;
    document.getElementById('val-duel-speed').textContent = `${s.duelSpeed.toFixed(1)}x`;

    document.getElementById('opt-duel-enabled').checked = s.duelEnabled;
    document.getElementById('opt-duel-cam').checked = s.duelCamera;
    document.getElementById('opt-shake').checked = s.shakeEnabled;
    document.getElementById('opt-dust').checked = s.dustEnabled;

    document.getElementById('opt-hud-opacity').value = s.hudOpacity;
    document.getElementById('val-hud-opacity').textContent = `${s.hudOpacity}%`;

    document.getElementById('opt-ui-scale').value = s.uiScale;
    document.getElementById('val-ui-scale').textContent = `${s.uiScale}%`;

    document.getElementById('opt-color-w').value = s.colorW || theme.w.css;
    document.getElementById('opt-color-b').value = s.colorB || theme.b.css;

    document.getElementById('opt-show-log').checked = s.showLog;
    document.getElementById('opt-show-captured').checked = s.showCaptured;
    document.getElementById('opt-show-hint').checked = s.showHint;
  }

  _applyAllSettings() {
    const s = this.settings;
    this.scene.applyVfxSettings(s);

    // Apply custom team colors to 3D scene if overridden
    if (s.colorW) {
      this.scene.setCustomTeamColor('w', parseInt(s.colorW.replace('#', ''), 16));
    }
    if (s.colorB) {
      this.scene.setCustomTeamColor('b', parseInt(s.colorB.replace('#', ''), 16));
    }
    this._applyThemeCss();

    // Apply UI layout & glass settings
    const root = document.documentElement;
    root.style.setProperty('--hud-alpha', (s.hudOpacity / 100).toFixed(2));
    root.style.setProperty('--ui-scale', (s.uiScale / 100).toFixed(2));

    document.getElementById('move-log-panel').classList.toggle('hidden', !s.showLog);
    document.querySelector('.captured-panel').classList.toggle('hidden', !s.showCaptured);
    document.querySelector('.hint-text').classList.toggle('hidden', !s.showHint);

    this._syncSettingsInputs();
  }

  handleSquareClick(square) {
    if (this.isBusy || this.engine.isGameOver() || this.pendingPromotion) return;
    if (this.mode === 'ai' && this.engine.getTurn() === 'b') return;

    this.audio.ensureContext();
    const turn = this.engine.getTurn();
    const clickedPiece = this.engine.getPieceAt(square);

    // If a piece is already selected and clicked square is a legal destination
    if (this.selectedSquare) {
      const targetMove = this.legalMoves.find((m) => m.to === square);
      if (targetMove) {
        if (this.engine.isPromotionMove(this.selectedSquare, square)) {
          this.pendingPromotion = { from: this.selectedSquare, to: square };
          document.getElementById('promo-modal').classList.remove('hidden');
          this.audio.playSelect();
          return;
        }
        this.executeMove(this.selectedSquare, square);
        return;
      }
    }

    // Select own piece
    if (clickedPiece && clickedPiece.color === turn) {
      this.selectedSquare = square;
      this.legalMoves = this.engine.getLegalMoves(square);
      this.scene.showMoveHighlights(square, this.legalMoves);
      this.audio.playSelect();
    } else {
      this.selectedSquare = null;
      this.legalMoves = [];
      this.scene.clearHighlights();
    }
  }

  executeMove(from, to, promotion = 'q') {
    const move = this.engine.makeMove(from, to, promotion);
    if (!move) return;

    this.selectedSquare = null;
    this.legalMoves = [];
    this.scene.clearHighlights();
    this.isBusy = true;

    if (!move.captured) {
      this.audio.playMove();
    }

    this.scene.setLastMoveHighlight(move.from, move.to, move.color);

    this.scene.animateMove(
      move,
      () => {
        this.isBusy = false;
        this._afterMoveUpdate();
      },
      {
        onMorphStart: () => this.audio.playMorph(false),
        onFirstSlash: () => this.audio.playBladeSlash(false),
        onFirstHit: () => this.audio.playClashSpark(),
        onFinisherSlash: () => this.audio.playBladeSlash(true),
        onImpact: () => this.audio.playCapture(),
        onMorphBack: () => this.audio.playMorph(true),
      }
    );
  }

  _afterMoveUpdate() {
    const status = this.engine.getGameStatus();

    // Check indicator
    if (this.engine.inCheck()) {
      const kingSq = this.engine.findKingSquare(this.engine.getTurn());
      this.scene.setCheckSquare(kingSq);
      if (!status.over) this.audio.playCheck();
    } else {
      this.scene.setCheckSquare(null);
    }

    this._updateHud();

    if (status.over) {
      this._showGameOver(status);
      return;
    }

    // Trigger AI move if it's Black's turn in AI mode
    if (this.mode === 'ai' && this.engine.getTurn() === 'b') {
      this.isBusy = true;
      this._setAiThinkingBadge(true);
      setTimeout(() => {
        const aiMove = this.engine.getBestMove(this.difficulty);
        this._setAiThinkingBadge(false);
        if (aiMove) {
          this.executeMove(aiMove.from, aiMove.to, aiMove.promotion || 'q');
        } else {
          this.isBusy = false;
        }
      }, 360);
    }
  }

  undoMove() {
    const history = this.engine.getHistory();
    if (history.length === 0) return;

    // In AI mode, undo both AI reply and player's previous move
    if (this.mode === 'ai' && this.engine.getTurn() === 'w' && history.length >= 2) {
      this.engine.undo();
      this.engine.undo();
    } else {
      this.engine.undo();
    }

    this.selectedSquare = null;
    this.legalMoves = [];
    this.scene.clearHighlights();
    this.scene.syncBoard(this.engine.getBoard());

    const updated = this.engine.getHistory();
    if (updated.length > 0) {
      const last = updated[updated.length - 1];
      this.scene.setLastMoveHighlight(last.from, last.to, last.color);
    } else {
      this.scene.setLastMoveHighlight(null, null, 'w');
    }

    const kingSq = this.engine.inCheck()
      ? this.engine.findKingSquare(this.engine.getTurn())
      : null;
    this.scene.setCheckSquare(kingSq);
    document.getElementById('gameover-modal').classList.add('hidden');
    this._updateHud();
  }

  resetGame() {
    this.engine.reset();
    this.selectedSquare = null;
    this.legalMoves = [];
    this.pendingPromotion = null;
    this.isBusy = false;

    this.scene.clearHighlights();
    this.scene.setLastMoveHighlight(null, null, 'w');
    this.scene.setCheckSquare(null);
    this.scene.syncBoard(this.engine.getBoard());

    document.getElementById('promo-modal').classList.add('hidden');
    document.getElementById('gameover-modal').classList.add('hidden');
    this._updateHud();
  }

  _setAiThinkingBadge(thinking) {
    if (!thinking) return;
    const badge = document.getElementById('turn-badge');
    const text = document.getElementById('turn-text');
    badge.className = 'turn-badge black-turn';
    text.textContent = 'AI COMPUTING...';
  }

  _showGameOver(status) {
    const theme = COLOR_THEMES[this.themeKey];
    const title = document.getElementById('gameover-title');
    const sub = document.getElementById('gameover-sub');

    if (status.type === 'checkmate') {
      const winnerLabel = status.winner === 'w' ? theme.w.label : theme.b.label;
      title.textContent = 'CHECKMATE';
      sub.textContent = `${winnerLabel} DOMINATES THE GRID`;
      this.audio.playVictory();
    } else {
      title.textContent = status.type.toUpperCase();
      sub.textContent = 'SYSTEM STALEMATE // DRAW';
      this.audio.playCheck();
    }

    setTimeout(() => {
      document.getElementById('gameover-modal').classList.remove('hidden');
    }, 550);
  }

  _updateHud() {
    const theme = COLOR_THEMES[this.themeKey];
    const turn = this.engine.getTurn();
    const inCheck = this.engine.inCheck();

    const badge = document.getElementById('turn-badge');
    const turnText = document.getElementById('turn-text');
    const sideLabel = turn === 'w' ? theme.w.label : theme.b.label;

    badge.className = `turn-badge ${turn === 'w' ? 'white-turn' : 'black-turn'}`;
    if (inCheck) {
      badge.classList.add('check-alert');
      turnText.textContent = `${sideLabel} // CHECK!`;
    } else {
      turnText.textContent = `${sideLabel} TURN`;
    }

    document.getElementById('btn-mode').textContent = this.mode === 'ai' ? 'VS AI' : '2P LOCAL';
    const diffBtn = document.getElementById('btn-diff');
    diffBtn.textContent = `AI: ${DIFF_LABELS[this.difficulty]}`;
    diffBtn.style.display = this.mode === 'ai' ? 'inline-block' : 'none';
    document.getElementById('btn-theme').textContent = this.themeKey.toUpperCase();

    // Captured pieces
    const captured = this.engine.getCapturedPieces();
    const capByW = document.getElementById('captured-by-w');
    const capByB = document.getElementById('captured-by-b');
    capByW.innerHTML = captured.b
      .map((p) => `<span style="color:${theme.b.css}">${PIECE_UNICODE[p]}</span>`)
      .join('');
    capByB.innerHTML = captured.w
      .map((p) => `<span style="color:${theme.w.css}">${PIECE_UNICODE[p]}</span>`)
      .join('');

    // Move history
    const history = this.engine.getHistory();
    document.getElementById('move-count').textContent = String(history.length);
    const list = document.getElementById('move-list');
    let html = '';
    for (let i = 0; i < history.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const wSan = history[i]?.san || '';
      const bSan = history[i + 1]?.san || '';
      html += `<div class="move-row">
        <span class="move-num">${moveNum}.</span>
        <span class="move-w">${wSan}</span>
        <span class="move-b">${bSan}</span>
      </div>`;
    }
    list.innerHTML = html;
    list.scrollTop = list.scrollHeight;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Chess2222App();
});
