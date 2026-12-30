# j13.dev

Jason Levy's games, apps and websites. Plain HTML, CSS and JavaScript with no build step.
Pushing to `main` publishes to [j13.dev](https://www.j13.dev).

    python3 -m http.server 5190 -d public   # then open /home.html or /sandbox.html

| Path | What it is |
| --- | --- |
| `public/home.html` | j13.dev |
| `public/sandbox.html` | sandbox.j13.dev, the playtest page |
| `public/style.css` | All styles |
| `public/board.js` | The playable J13 connector and its traces |
| `vercel.json` | Which address shows which page, and each game's direct link |

## Add a game
Each game is its own Vercel project, shown at `j13.dev/<name>/`. The game must load its files by relative path.

1. In `vercel.json`, copy the `/slowdoku/(.*)` rewrite and change both addresses.
2. In `public/sandbox.html`, copy a `.game` block and point it at the new link.
3. Put its picture in `public/img`.
