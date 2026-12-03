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

## Mac app

tiny table also runs as a small Mac app, built with [Tauri](https://v2.tauri.app/). It works fully offline, and "Download book" opens a normal Save dialog.

**Install:** download the `.dmg` from the [latest release](https://github.com/sepfivepencer/tiny-table/releases/latest), open it, and drag **tiny table** into Applications.

The app isn't signed with an Apple Developer ID, so macOS stops it the first time. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. If macOS says the app "is damaged", run this once in Terminal:

```bash
xattr -dr com.apple.quarantine "/Applications/tiny table.app"
```

**Make a new release:** bump `version` in `src-tauri/tauri.conf.json`, then push a tag. GitHub Actions builds a universal `.dmg` (Apple silicon and Intel) and publishes the release.

```bash
git tag v1.0.0
git push origin v1.0.0
```

To run the app locally you need [Rust](https://rustup.rs) and then `npm run app:dev`.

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

React 19, TypeScript and Vite, with no backend and no CSS framework. `src-tauri/` wraps the same app for the Mac.

```text
src/
├── App.tsx              # top bar, this week, my tables
├── reducer.ts           # every action: join, leave, host, chat, photos
├── store.tsx            # context + validated localStorage
├── photos.ts            # photo import and the offline book export
├── desktop.ts           # Mac app bridge: save dialog, open links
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
