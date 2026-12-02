# Share links (Open Graph for rooms)

GitHub Pages is static, so link previews can't show the room. This tiny Cloudflare Worker answers
`https://<worker>/?room=CODE&mode=coop|ffa|teams` with the right Open Graph tags and redirects people to the game.

Deploy (free, needs a Cloudflare account):

    cd share && npx wrangler login && npx wrangler deploy

Wrangler prints the URL (`https://gladiatorcs-share.<account>.workers.dev`). Put it in `SHARE_URL` (`js/net/lobby.js`);
until it is set, "Copy link" copies the direct game link (no room preview).
