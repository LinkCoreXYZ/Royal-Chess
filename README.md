<div align="center">

<img src="icon-192.png" width="120" alt="Royal Chess icon">

# ♚ Royal Chess

**Learn it. Play it. Master it.**

![Type](https://img.shields.io/badge/genre-board%20game-7c4dff)
![Modes](https://img.shields.io/badge/modes-vs%20computer%20%7C%202%20players%20%7C%20learn-f5c451)
![Offline](https://img.shields.io/badge/works-offline-3ecf7a)
![PWA](https://img.shields.io/badge/PWA-installable-2f8fd8)
![Frameworks](https://img.shields.io/badge/frameworks-none-lightgrey)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## 🎮 About the game

Royal Chess is a polished, phone-first chess game with the full official rules, a computer opponent with three difficulty levels, a two-player mode, and an interactive **Learn Chess** mode that teaches complete beginners from the very first move.

## ✨ Features

| | |
|---|---|
| ♞ **Learn Chess** | 12 hands-on lessons (44 steps): the board, every piece, check, checkmate, castling, en passant, promotion, piece values, forks and opening principles |
| 🎓 **Coach practice** | Play an easy opponent while the coach gives hints, explains ideas and warns you before you blunder a piece |
| 🤖 **vs Computer** | Easy, Medium and Hard, choose White, Black or Random |
| 👥 **Two players** | Pass-and-play on one device, optional board turning each move |
| ⏱ **Clocks** | Off, 3, 5, 10 or 15 minutes per player |
| 💡 **Hints & undo** | Ask for the best move, or take a move back |
| 🔊 **Sound** | Synthesised move sounds and gentle background music, separate volumes, vibration |
| 🎨 **Themes** | Royal, Ocean and Forest, in light, dark or system mode |
| 💾 **Autosave** | Continue exactly where you left off; settings and statistics are remembered |
| 📊 **Statistics** | Wins, draws, losses, streaks and results by difficulty |

## 🕹 Controls

- **Tap** a piece, then tap a highlighted square, or **drag and drop**.
- Keyboard (desktop): `Esc` pause or back, `U` undo, `H` hint, `F` flip board.

## 📜 Rules supported

Castling, en passant, pawn promotion, check, checkmate, stalemate, threefold repetition, the fifty-move rule and insufficient material. The rules engine is verified against standard perft test positions.

## 🗂 Project layout

```
index.html        manifest.json     sw.js
icon-192.png      icon-512.png
css/style.css
js/storage.js     settings, stats, saved game
js/engine.js      chess rules
js/ai.js          computer player (runs in js/aiworker.js)
js/sound.js       sound effects and music
js/tutor.js       lessons and coach
js/game.js        game controller
js/board.js       board view
js/ui.js          screens and dialogs
js/main.js        start-up
```

## 📄 License

Released under the [MIT License](LICENSE).
