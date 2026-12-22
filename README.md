# Portfolio

A one-page personal site. You are drawn live in 0s and 1s next to a football that turns slowly on a tilted axis. When the page loads, the ball fills the screen, flies off to the ground and rolls into place, and the digits it stirs up rise and build you. The cursor is a football too. It rolls as you move it and ploughs through the digits: they flip, glow, scatter and find their way back. Over a link it turns to glass, so you can read the link through it. Rolling it across the ball gives the ball a spin. Specks of dust drift behind the page. It is plain HTML, CSS and JavaScript, with nothing to build.

## View it

Open `index.html` in a browser.

## Change it

- Text and links are in `index.html`.
- Colours, type and the cursor are in `style.css`. `--accent` is the one colour on the page: the ball's panels, link hovers, the glow and some of the dust all use it. The tab icon, `ball.svg`, has its own copy.
- The drawing, the turning ball and the push are in `play.js`. `TURN` sets how many seconds one turn of the ball takes.
- `dust.js` draws the drifting specks.
- The way you appear when the page loads is `arrive` and `rise` in `play.js`. `HOLD`, `FLY` and `ROLL` set how many seconds the ball fills the screen, flies away and rolls. On a slow connection, or when you come back to the page, the ball only rolls in.
- `opening.js` draws the ball that fills the screen, with WebGL 2. Where WebGL 2 is missing, the ball only rolls in.
- `figure.js` holds the figure itself, as two grids of brightness values.
- `cursor.js` draws the football cursor. It rolls as the mouse moves, then settles into a slow spin. `IDLE` sets that spin.
- `cursor.png` and `cursor@2x.png` are the still football cursor for touch screens, reduced motion and no JavaScript.

`figure.js` is made from a photo that is not in this repository.

## Deploy

GitHub Pages serves the `main` branch at https://rahulshendre.github.io. Push to `main` to update the site. The `.nojekyll` file tells GitHub Pages to serve the files as they are.

`og.png` is the picture a link to the site shows on X, LinkedIn and chat apps. Those sites need its full address, so if the site moves to another domain, change the `og:url`, `og:image` and `twitter:image` lines in the `<head>` of `index.html`.

To remake `og.png`, take a 1200 by 630 screenshot of the page after the figure has drawn in.

## Fonts

Zen Kaku Gothic New and JetBrains Mono, both under the SIL Open Font License. The licenses are in `fonts/`.
