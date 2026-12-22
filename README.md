# Portfolio

A one-page personal site. You are drawn live in 0s and 1s next to a four-star ball that turns slowly on a tilted axis. The cursor is a football that rolls as you move it, and where it rolls through the drawing the digits get pushed aside, flip and spring back. Rolling it across the ball gives the ball a spin. It is plain HTML, CSS and JavaScript, with nothing to build.

## View it

Open `index.html` in a browser.

## Change it

- Text and links are in `index.html`.
- Colours, type and the cursor are in `style.css`.
- The drawing, the turning ball and the push are in `play.js`. `TURN` sets how many seconds one turn of the ball takes.
- `figure.js` holds the figure itself, as two grids of brightness values.
- `cursor.js` draws the football cursor. It rolls as the mouse moves, then settles into a slow spin. `IDLE` sets that spin.
- `cursor.png` and `cursor@2x.png` are the still football cursor for touch screens, reduced motion and no JavaScript.
- `../portfolio-01-source` rebuilds `figure.js` from the photo. It holds your photos, so keep it out of any deploy.
- The numbers in the text (51 merged pull requests, 81 reviews) are from 22 December 2026. Update them by hand.

## Before you deploy

`og.png` is the picture a link to the site shows on X, LinkedIn and chat apps. Those sites need its full address, so once the site has a domain, add these lines to the `<head>` of `index.html` and change `twitter:card` from `summary` to `summary_large_image`:

```html
<meta property="og:image" content="https://<domain>/og.png">
<meta name="twitter:image" content="https://<domain>/og.png">
```

Replace `<domain>` with the address the site is served from.

To remake `og.png`, take a 1200 by 630 screenshot of the page after the figure has drawn in.

## Fonts

Zen Kaku Gothic New and JetBrains Mono, both under the SIL Open Font License. The licenses are in `fonts/`.
