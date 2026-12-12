# Pocket Arcade

Free browser games built for your phone or desktop!

**Play:** https://quierksie.github.io/pocket-arcade/

## Profile
The **profile** button at the top of the arcade opens your profile: a pixel avatar (12 characters, 8 background colors), your name, the month you started, totals (games played, achievements, chess rating) and stats from every game (Deep Dig, Chess, Sudoku, Card Shop, Tidy Time), each with a Play link. The name is used on the Chess and Sudoku leaderboards unless you picked a different name inside the game. The profile is stored in `pocketArcade.profile` and also travels inside the Deep Dig save, so it syncs to your account when you're signed in, and wiping Deep Dig doesn't erase it.

## Ranks, daily quests and the shop
`arcade.js` is shared by the arcade page and Chess. It holds the avatars and frames, rank titles, tickets and daily quests.

- **Ranks:** your chess rating and puzzle rating each give you a rank named after a chess piece: Pawn (under 500), Knight (500), Bishop (800), Rook (1100), Queen (1400), King (1700) and Grandmaster (2000+), each with three steps (III, II, I). Ranks show on your rating cards, your profile, the friends list, other players' profiles and next to names in online games, and a "rank up!" banner pops up when you reach a new one.
- **Daily quests (Chess only):** three new chess quests every day: one puzzle quest, one game quest, and one more from puzzles, games or the Learn tab (for example "Solve 2 puzzles on Harder or Hardest", "Score 10 in one Puzzle Rush", "Beat Dex or a stronger bot", "Earn a star in the openings trainer"). Finishing one lets you claim tickets 🎟; finishing all three opens the Daily chest (🎟 50, plus 10 per day of streak up to +50). They're in Chess: **Daily quests** in the Play lobby and at the top of the Puzzles tab. The arcade page only shows your ticket count.
- **Shop:** on the arcade profile. Six more avatars (King, Wizard, Ninja, Panda, Unicorn, Pirate) and frames for your avatar (Bronze, Silver, Gold, Diamond, Rainbow) that other players see next to your name.
- **Other players' profiles:** tap someone on the Chess leaderboard or in your friends list to see their avatar, ranks and stats (chess record, puzzle rating, Rush best, achievements, and their Sudoku, Card Shop and Deep Dig numbers). These come from each player's public card (`players/{uid}`), which Chess updates while it's open.

## Chess profiles
Tap your rating card in the Chess lobby (or your card on the leaderboard) to open your profile; tap anyone on the leaderboard or in your friends list to open theirs. A profile shows a banner, avatar and frame, name in your name color, ranks, a short bio, chess and puzzle rating charts, highlights (best win, longest and current streak, win rate, favorite opening, Rush best, best puzzle streak, strongest theme), up to 3 showcased achievements, recent games, your head-to-head record with them, and more stats. **Customize profile** changes your avatar and its background, frame, banner, name color, bio and pinned achievements; locked items show their ticket price and you buy them with two taps. Name colors and avatars also show on the leaderboard and friends list.

## Offline
After your first visit the service worker (`sw.js`) keeps a copy of every game, the puzzles and the opening names, so the whole arcade opens and plays without internet. Online, it always checks for a newer version first. Signing in, cloud saves, leaderboards and online chess need a connection; your progress keeps saving on the device in the meantime.

## Deep Dig
Tap to mine, sell ores, upgrade your gear and drill toward the planet core.

- Hold down on the block with Power Grip, throw dynamite, and travel back to farm earlier layers.
- Prestige at Planet Core (460 m) for gems and permanent upgrades.
- Progress autosaves on your device. Use **More → Stats → Copy save code** to back it up or move it to another device.

## 8 Ball

- 3D view (`SV.view === 'iso'`): real WebGL table from `lib/three.min.js` (three r158, MIT, loaded on first use; falls back to the old texture view without WebGL). `g3Build` makes the bed + raised rails with the pockets cut through (rail hole = playing area joined with the pocket circles), pocket bottoms, legs, skirt and a shadow-only floor; the tops use the flat table art. The camera is the game's own `VIEW.M` turned into an orthographic 3D view matrix (pitch `SV.pitch`, right/middle-drag orbits, Shift+right-drag pans, zoom 0.5–4×), so aiming, guides and the cue still line up. Balls are their usual sprites placed in the scene (`g3Ball`), so rails hide them and potted balls drop into the hole. 2D canvas keeps the guides, markers and cue on top.
- Floating mode: `8ball.html?float=1` (opened by the app's 🪟 Float). Transparent page; the table is fitted in a movable box (`FS.tbl`) on a full-screen canvas, controls keep their default spot next to it until moved (`FS.pos`), any can be hidden (`FS.off`). `floatHit` tells the app which clicks belong to the game (table outline from `tableHull`). Own view setting (`FS.view`, default angled). `__poolSnap()` + `?resume=1` carry a game between windows.
- Cyber Sigil set: `sigil()` draws a mirrored thorn sigil (seeded), `thornPath` a tapered curved thorn, `chromeGrad` polished metal. 4 tables (Sigil, Chrome Thorn, Neon Sigil, Blood Sigil) with matching ball sets, 6 cues (own shop section, `set: 'sigil'`), 3 cue ball skins.
- Angled view is drawn from textures (`buildIsoTex` once, `drawIsoTable` per camera change): solid sides, rails raised `ISO_RAILH` off the cloth, camera eases to the turn target, fixed size at every angle. `camera()` is the cheap per-frame part of `layout()`. Ctrl + drag pans.
- Mini mode (`body.mini`, tiny windows): no header (☰ opens the pause menu, which also has zoom and fast forward), thin player strip, one slim control column.

- Pause menu (Esc or ‹ Menu): Resume, Restart, Forfeit (no tickets), Settings, Customize, How to play, 8 Ball menu, Arcade.
- Zoom (− / + buttons, +/- keys, Ctrl+scroll) centres on the cue ball each turn; layout picks upright vs sideways by whichever gives the bigger table (small windows). Fast forward ⏩ 1×/2×/4× (F). Angled view turns 360° (⟲ ⟳, Q/E, right-drag). Desktop: spin, power and fine aim on the right; the power bar shows your equipped cue.
- Bots: make-or-miss by `bot.make` minus shot difficulty; a miss uses the smallest aim error that keeps the ball out (jaw rattles instead of wild shots).

- Camera (Settings): Top-down or Angled. Everything maps through `VIEW.M` (table→screen affine) and `VIEW.cam` (camera axes for the ball sprites). Angled = isometric (45° turn, 0.5 squash) on wide screens, a straight down-the-table tilt on upright phones; balls are lifted a radius above the cloth (`TB2`), drawn back to front, table gets thickness in `withDepth`.

- Cue ball skins (Customize → Cue ball): 21 skins in `CB_SHOP` painted by `cuePaint` (Blood and Classic free, others 80–300 tickets, owned as `cb_<id>`). `SV.cueSkin`.
- Vampire table is a coffin: `themedTable` takes an `outline` (custom rail shape), `capArt` and `topArt`.

- Called pocket: on the 8 you tap a pocket to call it (`G.call8`); the 8 in another pocket loses. Bots call the pocket of the line they're playing.
- Ball sets: 9 classic + 23 themed sets (`TB`: palette, finish, rolling pattern) that match the themed tables. "Match table" (`SV.balls = 'match'`, default) picks the set that goes with the current table.

- Bots: Chalky (Easy), Kate (Medium), Bank Shot Bo (Hard), Vex (Expert). `botPlan` simulates candidate shots, then (Medium and up) re-checks the best few with the bot's own aiming error so risky shots get avoided. Beating a bot gives bonus tickets (+5/+15/+30/+60 on top of +15).

`8ball.html` — pool for two players on one device (pass & play).

- Real physics: balls slide then roll, bounce off cushions and pocket jaws, and the cue ball takes follow, draw and side spin (the white ball button).
- Aim by tapping, clicking or dragging on the table; fine-tune with the ridged wheel, mouse wheel or arrow keys (using the wheel or power bar locks the aim). Shoot by dragging the Power bar down and letting go.
- Full rules: break from behind the line, open table until someone sinks a ball, solids/stripes, fouls (scratch, no hit, wrong ball first, no cushion after contact) give ball in hand, 8 on the break gets re-spotted, sink the 8 early or scratch on it and you lose.
- Phones get an upright table. Customize screen (menu or Settings) with live previews: 29 tables in Cozy (Mochi Bunny, Sleepy Panda, Kitty Café, Honey Bear), Light and Dark sections, 9 ball sets, 10 cloth colours and a cue shop.
- Cue shop: 53 cues (Common to Legendary), including 16 "special shapes" with stars, flowers, wings, horns, tentacles, crowns and more sticking out, bought with arcade tickets (shared with Chess, stored in the profile as `cue_<id>`). Tap a cue for a big preview, Try it in a game before buying, then Buy or Equip. Every finished 8 Ball game gives +15 tickets.
- Bots (Chalky, Kate, Bank Shot Bo, Vex) are built in the code but hidden from the menu for now.

## Chess
Play against six bots, from Pip (250) to Titan (2300). Pick your color, drag or tap to move, and use hints when you're stuck (games with hints don't count toward your rating). Takebacks are optional: turn them on before a game and wins give half the rating points. After a game, every move gets rated (best, excellent, good, inaccuracy, mistake, blunder) with your accuracy, and bad moves show the better move. While the bot is thinking you can premove: pick a piece and a square and it plays as soon as it's your turn.

### Play a friend online
**Play a friend online** (under Play a friend) lets you play someone on another device. One player taps **Create game**, picks a color and clock, and sends the 6-letter code or link. The other taps **Join** (or just opens the link). Moves, clocks, draw offers, resigning and rematches (colors swapped) all sync live through the arcade's Firebase database, and leaving or refreshing keeps the game so you can tap **Continue game**. Both players need to be signed in to an arcade account. Results count toward your head-to-head record against that friend. Online games have no takebacks. When you create a game or challenge a friend you pick **Casual** (no rating change) or **Rated** (both players' chess ratings change, with the same math as bot games, against the other player's rating when the game started; aborted games under 2 moves don't count). Rated online results also show on your profile as a separate W/L/D record.

The live Firestore rules (Firebase console → Firestore → Rules, published 2026-11-20) cover saves, the leaderboard (Chess and Sudoku) and online chess. The online-chess part:
```
match /chessOnline/{code} {
  allow read: if request.auth != null;
  allow create: if request.auth != null && request.resource.data.host == request.auth.uid
                && request.resource.data.players == [request.auth.uid];
  allow update: if request.auth != null && (request.auth.uid in resource.data.players
                || (resource.data.status == 'waiting' && request.resource.data.players.hasAll(resource.data.players)
                    && request.resource.data.players.size() == 2 && request.auth.uid in request.resource.data.players));
  allow delete: if request.auth != null && request.auth.uid == resource.data.host;
}
```
and the leaderboard part:
```
match /leaderboard/{uid} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && request.auth.uid == uid;
}
```

### Friends
**Friends** in the Play lobby: everyone signed in gets a 7-letter friend code (and a link, `chess.html?friend=CODE`). Type a friend's code, or open their link, to send a request; they accept it from the same screen. The list shows who's online (Chess open in the last 2½ minutes), when they were last seen and their rating. **Challenge** picks your color and clock and sends it; your friend gets a bar at the top of Chess with **Play** or **Not now**, and the game starts for both of you as soon as they tap Play. During online games there's a row of emotes (👋 👍 😂 😮 😅 🔥 🤝 and GG!, Nice move!, Oops!, Your turn!, Hmm...) that pop up next to your name on both screens. Online games and the player plates show the avatar you picked on the arcade profile.

These need three more parts in the Firestore rules:
```
match /players/{uid} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && request.auth.uid == uid;
}
match /friends/{id} {
  allow read, delete: if request.auth != null && request.auth.uid in resource.data.users;
  allow create: if request.auth != null && request.resource.data.by == request.auth.uid
                && request.auth.uid in request.resource.data.users && request.resource.data.users.size() == 2
                && request.resource.data.status == 'pending'
                && id == request.resource.data.users[0] + '_' + request.resource.data.users[1];
  allow update: if request.auth != null && request.auth.uid in resource.data.users
                && resource.data.by != request.auth.uid && request.resource.data.status == 'friends'
                && request.resource.data.users == resource.data.users && request.resource.data.by == resource.data.by;
}
match /challenges/{id} {
  allow read, delete: if request.auth != null && (resource.data.to == request.auth.uid || resource.data.from == request.auth.uid);
  allow create: if request.auth != null && request.resource.data.from == request.auth.uid
                && (exists(/databases/$(database)/documents/friends/$(request.resource.data.from + '_' + request.resource.data.to))
                    || exists(/databases/$(database)/documents/friends/$(request.resource.data.to + '_' + request.resource.data.from)));
  allow update: if request.auth != null && (resource.data.to == request.auth.uid || resource.data.from == request.auth.uid)
                && request.resource.data.from == resource.data.from && request.resource.data.to == resource.data.to;
}
```

### Puzzle difficulty
Under **Rated puzzles** there's a five-step difficulty switch, the same idea as chess.com's puzzle difficulty setting: **Easiest** (about 300 below your rating), **Easier** (150 below), **Normal** (near your rating, the default), **Harder** (150 above) and **Hardest** (300 above). It also sets where theme practice starts. The Rated puzzles button shows what's at stake, for example "Hardest · solve about +81, miss about −15".

Harder levels are higher stakes: a miss costs more than a miss on Normal (1.25× on Harder, 1.5× on Hardest), and a solve pays a lot more, sized so the odds stay fair and your rating still lands where your skill is over time (capped at 8× a Normal win). Easier levels are lower stakes: the usual rating change scaled to 0.8× (Easier) or 0.6× (Easiest).

### Puzzles from your games
When the review of a game against a bot or an online friend finishes, each of your mistakes, blunders and misses that had one clearly best answer (at least 2 pawns better than anything else, or the only mate) becomes a puzzle. A background worker extends the line with the opponent's best reply and your next move for as long as that move is still the only good one. The Analysis tab shows "N puzzles from your mistakes · Solve", and the Puzzles tab has a **From your games** card with what's left to solve and your recent ones. Results say what you played in the game and what was best. Up to 4 puzzles per game, 150 kept. Unrated; the Learn from it and Mistake fixer achievements count clean solves. Opening an old bot game from History also checks it for puzzles.

### Practice by theme
The Puzzles tab has a **Practice by theme** card: checkmates (mate in 2, 3, 4+, back rank), tactics (fork, pin, skewer, discovered attack, hanging piece, sacrifice, quiet move, promotion), game phase, and puzzle length. Pick one to get puzzles of that kind near your rating; it gets about 60 points harder after each clean solve and easier after a miss. It's unrated, hints and the solution are free, and each tile shows how often you solve that theme cleanly. Theme tags on any puzzle result are buttons that start practice for that theme.

Pins, skewers, discovered attacks and quiet moves are tagged by `tools/puzzlegen/themes.js`, and only when the line actually wins the piece involved. New puzzles get these tags automatically; `node tools/puzzlegen/retag.js --write` adds them to existing ones.

### Puzzle Rush
On the Puzzles tab, **Puzzle Rush** gives you 3 or 5 minutes to solve as many puzzles as you can. They start easy (about 400) and get harder with every solve, short puzzles first. A wrong move is a strike, shows you the right move, and moves on to the next puzzle. Three strikes or running out of time ends the run (leaving the screen ends it too). The end card shows your score, your best, and every puzzle you saw; tap one to try it again with hints and the solution. Your best 3-minute and 5-minute scores are saved, go on the **Rush** leaderboard, and unlock the Rush 10/20/30 achievements. Rush doesn't change your puzzle rating.

### Leaderboard
The **Leaderboard** tab (next to Play bots and Puzzles) switches between chess and puzzle ratings, and shows your place and how many points you are behind the player above you.

### Openings
The opening's name (from Lichess's free CC0 list of about 3,500 openings, built into `openings.json` by `tools/openings/`) shows under the board during games and replays, in Game history, and in shared PGNs.

The **Learn** tab has an openings trainer with 16 main lines (8 as White, 8 as Black, in `tools/openings/lines.js`; `node tools/openings/check-lines.js` checks them). **Learn** shows each of your moves with an arrow and why it's played; **Practice** makes you play the line from memory. A clean practice run earns a star, and 3 stars means mastered.

### Endgame practice
The Learn tab also has 8 endgames to play against the full-strength engine: queen, two-rook, rook and two-bishop checkmates; king and pawn (win, and hold the draw as Black); the Lucena (build a bridge) and the Philidor (hold the draw as Black). Each has **Tips** explaining the technique. Wins earn 1 to 3 stars by move count (hints cost a star). Stalemating, losing the piece you need, or letting the pawn queen ends the attempt with an explanation. `node tools/endgames/check.js` checks the starting positions.

### Achievements
42 badges across chess, friends, bots, puzzles and the Learn tab, worked out from stats the game already keeps, so earlier progress counts. New ones pop up with a banner; **Achievements** on the Chess menu shows them all with progress bars. Unlocks are saved in `SV.ach`.

### Game history
Every finished chess game (bots, same phone, online) is saved on your device, newest first, up to 300. **Game history** on the Chess menu lists them with filters and your wins, losses, draws and win rate. Tap one to replay it with move ratings. **Share** (after any game, or on a replay) copies a link that opens a replay of the game, or the PGN for chess.com / Lichess.

### Puzzle explanations
Each puzzle starts with what the opponent just played and a goal that doesn't give the answer away ("Calculate a way to win material", "Find checkmate in 2", "Find the move that saves the game"). A wrong move plays out the opponent's best answer on the board with an explanation ("You take the pawn, but Black takes back with Qxd7, so you lose your queen for it"), then puts the board back. Correct moves and the opponent's replies get a short note, the Solution button explains each move as it plays, and the result card has a **How it works** walkthrough of the whole line.

### Hints
**Hint** works against bots and in Play a friend (same phone). It checks every legal move and the opponent's best answer to each, then shows a panel with the ★ best move and why (wins a piece, forks, stops a checkmate threat, develops a piece...), the next best moves with how they compare, and a tempting capture or check that doesn't work, with the reply that punishes it. Tap a move in the panel to see it on the board, or tap Hint again to hide it. In Play a friend, the result screen shows how many hints each player used. Bot games with hints are unrated.

### Layout
On computers (1024px and wider) Chess uses a chess.com-style layout that never scrolls: a side rail (Play, Puzzles, Learn, Leaderboard, History, Achievements, then Arcade, Settings, Colors, Light/dark and Collapse), the board centered and sized to the window, and a 360px panel on the right with everything else. Tablets get an icon-only rail and a 300px panel. Phones keep the single column with a bottom tab bar on the menu screens. Each screen's markup is split into `.stage` (board) and `.panel` (the rest).

During a game the panel has three tabs: **New game** (back to the lobby), **Moves** (the move list with piece icons, plus first/back/forward/last buttons that also work mid-game) and **Analysis** (hints, and the full review once the game ends). Resign, Abort and Draw ask for a second tap to confirm. The Play screen is a lobby: pick a time control (Bullet, Blitz, Rapid or none), color and takebacks, tap a bot to select it and press **Play**. Bot games now use the clock too.

When a game ends, a result card appears over the board (full screen on phones) with the outcome, how it ended, both players with ratings and rating change, **Game Review** (opens the accuracy summary on the Analysis tab), **New** (back to the lobby) and **Rematch**. The ✕ closes it so you can look at the final position.

### Settings
The gear button (header on phones, rail on computers) opens Settings: how arrows are drawn (Alt + click, right-click drag, or both), light/dark, and a shortcut to colors.

### Arrows
By default, hold **Alt** (Option on Mac) and drag on the board to draw an arrow, or Alt + click a square to highlight it. Alt alone draws orange, Alt+Shift green, Alt+Ctrl/Cmd red and Alt+Shift+Ctrl/Cmd blue. In Settings you can switch to right-click drag (plain, Shift, Ctrl/Cmd, Alt for the four colors) or allow both. A normal click clears them. On a phone, use the **Arrows** button instead. Right-click cancels a premove.

### Color setups
Tap the palette button to customize every color, then **Save as new** under *My setups* to keep that look under a name. Tap a setup to switch to it, and use **Update**, **Rename** or **Delete** on the one you picked. Once you have two or more, the ⇄ button next to the palette flips through them without opening the editor.

### Your own pictures
In the color editor, the **Screen** tab lets you upload any picture as the background (with a Fade slider so text stays readable), and the **Pieces** tab lets you tap any of the 12 pieces to replace it with your own picture. Transparent PNGs work best for pieces. Empty space around them is trimmed off automatically. Pictures are shrunk and saved on your device, and they're included when you save a color setup.

### Chess puzzles
Rated puzzles matched to your skill (Standard, Hard or Extra Hard), a daily puzzle with a streak and an archive back to 2016, and the Puzzle Journey from Wood to Legend. After each puzzle you get its rating, themes and target time, and you can open it on an analysis board to test other lines against the engine.

Tip: in Safari, tap Share → Add to Home Screen to play it like an app.

