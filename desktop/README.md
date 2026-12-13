# Arcade (Pocket Arcade for Windows)

A small app that opens Pocket Arcade in its own window.

- Drag the edges to resize it. It remembers its size, position and the last page you were on.
- **📌 Pin on top** in the menu bar (or **Ctrl+T**) keeps it above your other windows.
- **✂ Crop** (or **Ctrl+K**): drag a box around what you want to keep and the window shrinks to just that. Resizing zooms the cropped part instead of moving things around. **Esc** or **✂ Uncrop** goes back.
- **Board only** (Ctrl+B, the crop button in Chess, or the B key): just the chessboard in a square window. Esc goes back.
- While cropped the menu bar hides; press **Alt** to show it.
- **Window** menu: Phone size / Tablet size / Big, full screen (F11), zoom.
- **Go** menu: Chess (Ctrl+1), Arcade home (Ctrl+2), reload (F5).

It loads the live site, so game updates show up without downloading a new app.
The app itself is installed with `Arcade-Setup-<version>.exe` and updates itself: it checks GitHub releases on start (and every 4 hours), downloads in the background, shows **⬆ Restart to update** and installs on restart or when you next close it. **Window → Check for updates** checks now.

Build: GitHub Actions builds `PocketArcade.exe` and publishes a release whenever anything in `desktop/` changes (bump `version` in package.json for a new release) (see `.github/workflows/desktop.yml`) and attaches it to a release.
Local: `npm install`, then `npm start` to try it, `npm run dist` to build.

- v1.2.2: ⟳ Reload in the menu bar (also F5): clears the offline copy and reloads the newest version of the site; saves and sign-in are kept.
- v1.2.3: "Restart to update" reopens the app after installing (clean quit before the installer runs, plus a hidden PowerShell helper that starts Arcade if the installer didn't).
- v1.2.4: (Hive bee overlay — removed in 1.2.5)
- v1.2.5: Removed the Hive bee game and its desktop overlay.
- v1.2.6: 🪟 Float in the menu bar (or ☰ in 8 Ball → Float on your desktop): 8 Ball sits on your desktop in a see-through window and brings the game you're playing with it. Only the table and its controls take clicks. Hold Alt and drag the table or any control to move it, Alt + scroll on the table to resize it. The toolbar has 👁 Pieces (hide any control, switch the 3D view), 📌 On top / 🖥 On desktop (behind your windows), and ✕ to go back to the app window with your game.
- v1.2.7: 🙈 Hide key: press Alt + ` (works even while another game, like Rainbow Six, has focus) to hide Arcade instantly, sound muted and the game paused; press it again to bring it back. Pick a different key in Window → Hide key, or ☰ in 8 Ball → Hide key.
