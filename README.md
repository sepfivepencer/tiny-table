# tiny table

**Small plans for three to six people on campus, and a tiny photobook after.**

Each plan is a little round table with empty chairs. Take a seat and a table chat opens. When the table is full, it glows. After the table has met, everyone drops in their photos and it turns into a tiny book you can flip through and download as one offline HTML file.

No feed, no followers, no account. Everything runs in the browser.

![This week's tables](./docs/tables.jpg)

<table>
  <tr>
    <td width="68%"><img src="./docs/book.jpg" alt="A tiny book from last week's table" /></td>
    <td width="32%"><img src="./docs/mobile.jpg" alt="A table on a phone" /></td>
  </tr>
  <tr>
    <td align="center">After the table: a tiny book</td>
    <td align="center">On a phone</td>
  </tr>
</table>

## What you can do

| | |
| --- | --- |
| **This week** | Browse tables by kind (food, move, study, walk, make, music) and take a seat |
| **Host** | Set a table for 3 to 6 people with a day, time, place and a note |
| **Table chat** | Opens only for the people sitting at that table |
| **My tables** | Your week at a glance, plus the books you're part of |
| **Tiny books** | Flip through a past table's photos, add your own, and download the book as one HTML file that works offline |

Photos are resized in the browser and re-encoded, which also strips EXIF data such as location. They are never uploaded.

## Design

The look borrows the calm of [jiajialin.me](https://www.jiajialin.me): a warm off-white canvas, soft gray secondary text, a serif ([Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif)) for display type, rounded cards, frosted pill navigation and one slow ease, `cubic-bezier(0.22, 1, 0.36, 1)`, for every movement. The one playful moment is the table itself: chairs fill one by one. Dark mode and reduced motion are supported.

All tokens live at the top of [`index.css`](./index.css).

## Run it

Node.js 20 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # typecheck + tests + build
```

The demo saves to `localStorage`. "reset demo" in the footer brings back the sample week.

## How it's built

React 19, TypeScript and Vite, with no backend and no CSS framework.

```text
src/
├── App.tsx              # top bar, this week, my tables
├── reducer.ts           # every action: join, leave, host, chat, photos
├── store.tsx            # context + validated localStorage
├── photos.ts            # photo import and the offline book export
├── data.ts              # the sample week
└── components/
    ├── TableArt.tsx     # the round table, drawn in SVG
    ├── TinyBook.tsx     # page-turning book
    ├── TableSheet.tsx   # a table's details, chat and book
    └── HostSheet.tsx    # set a new table
```

GitHub Actions runs the checks on every push and deploys `main` to GitHub Pages.

## Where it came from

tiny table merges two earlier projects, **Together** (a campus community network) and **Pastvision 拾影** (a browser photobook studio). The sample coast photos come from Pastvision.

## License

MIT
