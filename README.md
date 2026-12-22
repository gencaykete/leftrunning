# leftrunning

**Find the dev servers you forgot to stop, see why they look forgotten, and get your memory back.**

[Türkçe](README.tr.md)

```bash
npx leftrunning
```

```text
2 forgotten servers · 1.8 GB

❯ [x] :3000  old-blog  Next.js   4d  1.2 GB  orphaned · no git activity for 12d · up 4d
  [ ] :5173  demo-app  Vite      2d  640 MB  folder deleted · up 2d
  [ ] :8000  shop/api  Uvicorn   3h  210 MB  in use · 1 connection

~/code/old-blog
1 selected · 1.2 GB
```

Nothing is selected for you, and nothing stops until you press enter.

## How it decides

| Sign | Weight |
|---|---:|
| The project folder was deleted, for example a removed git worktree | 100 |
| Orphaned: the terminal, editor or agent that started it is gone | 40 |
| No git activity (commit, checkout, staging) for 3 days | 30 |
| Running for 8 hours / 24 hours | 15 / 30 |

A server at 50 or more is called forgotten. If anything is connected to it, such as an open browser tab, it is **in use**, whatever the score. This is a guess from a single look at your machine, which is why you make the choice.

## What it leaves alone

- Databases, web servers such as nginx, and processes run by launchd, systemd or PM2
- Other users' processes and editor extensions
- Your shell: wrappers such as `npm run dev` stop with the server, the terminal above them does not

Before stopping anything it checks again that each process is still the one you saw. Servers get a normal shutdown signal first. If one ignores it for 5 seconds, you are asked before it is forced.

## Options

```text
--list         print the list and exit
--json         print the list as JSON and exit
--lang en|tr   language (default: from your system)
```

## Platforms

macOS, Linux and Windows, with Node.js 20.12 or later. No dependencies, no network requests.

On Windows, two things differ: working directories are not available, so the project is worked out from the command line and is sometimes unknown, and stopping is always forced.

Memory is the sum of each process's resident memory. Shared pages are counted more than once, so treat it as an estimate.

## Development

```bash
npm install
npm run dev     # needs Node.js 22.18 or later
npm test
```

## License

MIT
