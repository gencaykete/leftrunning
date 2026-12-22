# leftrunning

**Find the dev servers you forgot to stop, see why they look forgotten, and get your memory back.**

[Türkçe](README.tr.md)

```bash
npx leftrunning
```

![leftrunning lists three forgotten dev servers, and stops them after they are selected](demo/demo.en.gif)

<sub>Recorded with sample projects; their ages are staged. See [demo/](demo/).</sub>

Nothing is selected for you, and nothing stops until you press enter.

## In your browser

```bash
npx leftrunning --ui
```

![A building at night: each server is a window, forgotten ones are lit, and a list below says why and offers to stop them](demo/ui.png)

<sub>Sample projects; their ages are staged.</sub>

Every server is a window, as wide as the memory it uses. The lit ones look forgotten, and stopping one turns its light off.

The page is served only to your own computer, needs a one-time link, and loads nothing from the internet. It quits by itself a few minutes after you close the tab.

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
--ui           open the list in your browser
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
