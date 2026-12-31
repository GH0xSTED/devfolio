# j13.dev

The J13 game studio site, part of HYPERGHOST. Two 3D pages made with Three.js.
Pushing to `main` publishes to [j13.dev](https://www.j13.dev) and [sandbox.j13.dev](https://sandbox.j13.dev).

    npm install
    npm run dev      # then open http://localhost:5190/home.html or /sandbox.html
    npm run build    # writes public/js. Commit the result, because Vercel only serves files

| Path | What it is |
| --- | --- |
| `public/home.html`, `src/home.js` | j13.dev: a flight along a circuit board, one stop per section |
| `public/sandbox.html`, `src/sandbox.js` | sandbox.j13.dev: sand you can dig, with the games as toys. The box is built to fit the screen |
| `src/lib.js` | Lighting, wood, and small electronic parts used by both |
| `public/style.css` | All styles |
| `public/models` | Toys, made from Slowdoku's Blender art by `tools/export-toys.py`. The cat comes from `tools/export-cat.mjs` in Sunspot |
| `vercel.json` | Which address shows which page, and each game's direct link |

## Add a game
Each game is its own Vercel project, shown at `j13.dev/<name>/`. The game must load its files by relative path. Publishing the game's own project updates it here too.

1. In `vercel.json`, copy the `/slowdoku/(.*)` rewrite and change both addresses.
2. In `public/sandbox.html`, copy a `.toy` link and give it a new id.
3. In `src/sandbox.js`, add a pair of names to `GAMES`. That makes room for the game and sets `spot` for its sign and toy. Then build both and add them to `links` in `build()`.
4. If it was made for VR, call `goggles()` on its sign, and copy the "Made for VR" line into its `.toy` link and the headset icon next to its name in `public/home.html`. If it plays well on a phone, do the same with `phone()`, the "Plays well on a phone" line and the phone icon.

## Add a project to the home page
Copy a `.stop` section in `public/home.html`, alternating `left` and `right`, and point `data-picture` at a 960 x 600 screenshot. The board grows to fit. `data-part` picks the small part mounted beside it.
