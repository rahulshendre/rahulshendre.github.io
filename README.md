# Portfolio

A one-page personal site. You are drawn live in 0s and 1s next to a football that turns slowly on a tilted axis. When the page loads, a football is kicked at the camera, hangs in slow motion and hits the glass. A ripple runs through the leather, and the panels turn over one by one with the page on their other side. Your name opens as 0s and 1s that close up into letters. The cursor is a football too. It rolls as you move it and ploughs through the digits: they flip, glow, scatter and find their way back. When it touches a link, it shrinks and the letters flip through 0s and 1s before they settle back. Rolling it across your name breaks the letters into digits. Rolling it across the ball gives the ball a spin.

**Kick the ball** treats the football as a pod. The ball flies off through your name and is gone, and Kubernetes starts another one: the line under it shows what `kubectl get pods` would say. Specks of dust drift behind the page. It is plain HTML, CSS and JavaScript, with nothing to build.

## View it

Open `index.html` in a browser.

## Change it

- Text and links are in `index.html`.
- Colours, type and the cursor are in `style.css`. `--accent` is the one colour on the page: the ball's panels, link hovers, the glow and some of the dust all use it. The tab icon has its own copy.
- The drawing, the turning ball and the push are in `play.js`. `TURN` sets how many seconds one turn of the ball takes. `glitch()` turns short runs of digits blue, many of them while the page scrolls. `IDLE` sets how often it happens the rest of the time.
- `dust.js` draws the drifting specks.
- `kick.m4a` is the sound of the opening. Browsers block sound until the visitor presses something, so the first opening is silent. The **Replay with sound** button under the football plays it again with the sound. `LEAD` in `play.js` is how many seconds into the file the kick comes. If you change any of the times in `opening.js`, make the sound again to match.
- `boot.m4a` and `miss.m4a` are the sounds of **Kick the ball**. The first is for a ball that hits your name, the second for one that misses it. They follow the times at the top of `kick.js`.
- `opening.js` draws the opening, with WebGL 2. `KICK`, `SLOW` and `SLAM` set how many seconds the ball flies in, hangs in slow motion and needs from there to the glass. `LOOSE` is the wait before the first panel moves, `WAVE` is the time from the first panel to the last, and `TURN_OVER` is how long one panel takes. The page skips the opening on a slow connection, when you come back to the page, and where WebGL 2 is missing. You are then there at once. Scrolling, a key or a click ends it early.
- `name.js` turns your name into digits and back. It uses the same digits and the same push as the figure.
- `kick.js` runs **Kick the ball**: `HIT`, `GONE`, `MAKE`, `READY` and `DONE` are the seconds from the kick to each step. `shot()` picks a random line of the text for each kick. The ball flies through it, never close to the way it went before and never through the figure.
- `counter.js` writes the last line of the page: how many people were here and how many times the ball was kicked. A browser counts as one visitor a day, and every kick counts. If the counter does not answer, the line stays hidden.
- `figure.js` holds the figure itself, as two grids of brightness values.
- `cursor.js` draws the football cursor. It rolls as the mouse moves, then settles into a slow spin. `IDLE` sets that spin.
- `flip.js` turns the letters of a link into 0s and 1s. `STAY` sets how many milliseconds they show. It draws the digits over the text and never changes the text itself, so screen readers and copying are not affected.
- `icon.svg` is the tab icon: the figure and the ball from `figure.js`, on a grid of 32 by 32 pixels. `favicon.ico` has a smaller drawing for 16 pixels. `favicon.ico` and `touch.png` are the same icon for older browsers and for phone home screens. Make them again if you change it.
- `FACE` in `play.js` is the row of the drawing that your name lines up with on a wide screen.
- `cursor.png` and `cursor@2x.png` are the still football cursor for touch screens, reduced motion and no JavaScript.

`figure.js` is made from a photo that is not in this repository. `kick.m4a`, `boot.m4a` and `miss.m4a` are made by a Python script that is not in this repository either. It mixes computed sounds with recordings from [Freesound](https://freesound.org), all released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

## Deploy

GitHub Pages serves the `main` branch at https://rahulshendre.com. Push to `main` to update the site. The `.nojekyll` file tells GitHub Pages to serve the files as they are.

`og.png` is the picture a link to the site shows on X, LinkedIn and chat apps. `figure.png` is the picture of you for search engines, named in the `application/ld+json` block.

The last script in `index.html` counts visits with [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/). It sets no cookies. The `token` in it is public.

The numbers in the last line come from a [Cloudflare Worker](https://developers.cloudflare.com/workers/) at `count.rahulshendre.com`. Its code is in `counter/worker.js` and the tables of its D1 database are in `counter/schema.sql`. The Worker needs a D1 binding named `DB`. A push does not deploy it: copy the code into the Worker in the Cloudflare dashboard.

If the site moves to another domain, change the address in these places:

- the `canonical`, `og:url`, `og:image` and `twitter:image` lines and the `application/ld+json` block in the `<head>` of `index.html`
- `CNAME`, which GitHub Pages reads for the custom domain
- `robots.txt`
- `sitemap.xml`
- `SITE` in `counter/worker.js` and `SERVER` in `counter.js`

When you change the text, set `dateModified` in `index.html` and `lastmod` in `sitemap.xml` to that day.

To remake `og.png`, take a 1200 by 630 screenshot of the page after the figure has drawn in.

## Logos

The envelope, GitHub and LinkedIn logos in the header come from [Font Awesome Free](https://fontawesome.com) 5.15.2, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The logos belong to their owners.

## Fonts

Zen Kaku Gothic New and JetBrains Mono, both under the SIL Open Font License. The licenses are in `fonts/`.
