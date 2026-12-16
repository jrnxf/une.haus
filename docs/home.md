# home board

The home page (`/`, `src/routes/index.tsx`) is a board: an ask box, one card for each game, the newest chat messages and posts, and links to tricks, vault and users.

## Data

One server function, `home.board` (`src/lib/home/`), returns everything the board shows: the open rounds of each game, three chat messages and three posts. The read is small on purpose. It does not reuse the list queries of `/chat`, `/posts` or `/games`, which load much more.

The board shows no counts and no times. It must not show how quiet the site is.

## The game cards

`getHomeGames` (`src/lib/home/ops.server.ts`) lists the open rounds of each game. Each game caps its open rounds, so every round gets one line on its card:

- rack it up - the active round ("land this week's sets", links to `/games/rius/active`) and the upcoming round ("post sets for next week", links to `/games/rius/upcoming`).
- back it up - every chain, at most three.
- stack it up - every active round, at most three.

A back it up or stack it up line shows the round's head: its newest live set by chain position, and who set it. It links to that set's page, which plays the video and has the button to continue. A round with no live set shows "new round" and links to the round page. Lines sort by the head's age, newest first. Rounds with no head come last.

The card header links to the game page. A green dot shows when the game has an open round. A game with no open round shows only its header.

## The ask box

A member's question starts a new ask thread and opens `/ask`. A guest goes to sign-in first. See `docs/ask.md`.
