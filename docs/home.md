# home board

The home page (`/`, `src/routes/index.tsx`) is a board: an ask box, the game cards, the newest chat messages and posts, and links to tricks, vault and users.

## Data

One server function, `home.board` (`src/lib/home/`), returns everything the board shows: the game cards, three chat messages and up to eight posts. The read is small on purpose. It does not reuse the list queries of `/chat`, `/posts` or `/games`, which load much more.

The board shows no counts and no times. It must not show how quiet the site is. A list that has more than it shows says "more", never how many.

## The game cards

`getHomeGames` (`src/lib/home/ops.server.ts`) reads the games. Rack it up is a bar across the board. Back it up and stack it up sit side by side below it.

### Rack it up

- Left, "this week": the three newest sets of the active round, as lines (trick, rider), each linking to its set page. With more sets, a "more sets →" line links to `/games/rius/active`. With no sets this week, it says "no round this week. post a set to start next week." and the green dot is off.
- Right, "next week": the first names of up to four riders who posted for the upcoming round, newest first. With more riders, an "and more" link to `/games/rius/upcoming` sits on its own line. With no riders, it says "no one has posted yet." The "join" button sits in the bottom right and goes to `/games/rius/upcoming`.

### Back it up and stack it up

One line for each open round (each game caps them at three). A line shows the round's head: its newest live set by chain position, and who set it. It links to that set's page. A round with no live set shows "new round" and links to the round page. Lines sort by the head's age, newest first, and rounds with no head come last.

With no open round, the card shows a prompt and a "start" button to the game page. Stack it up keeps three rounds open, so in practice only back it up shows this.

The card header links to the game page. A green dot shows when the game has something to play.

## Chat and posts

Chat looks like the chat page: the name shows once for messages in a row from one rider, the reader's own messages sit on the right, and a bubble shows at most two lines.

On a laptop, chat sets the height of its row, and no row shrinks below its content, so a short screen scrolls the page. The posts card has `contain: size`, so it adds no height of its own, and its list wraps into a hidden column, so it shows only the whole posts that fit. Nothing moves after load. On a phone the cards stack, and posts shows its first three.

## The ask box

A member's question starts a new ask thread and opens `/ask`. A guest goes to sign-in first. See `docs/ask.md`.
