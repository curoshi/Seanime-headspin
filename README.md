# Headspin for Seanime

<img src="icon.png" width="96" alt="">

A [Seanime](https://seanime.app) plugin that picks your next anime or manga from your AniList lists. Inspired by [spin.moe](https://spin.moe).

![The Spin page, showing the wheel, numbered picks beside it and options below](images/wheel.png)

*The covers in these screenshots are placeholders.*

## What it does

- **Spin page:** a wheel made of cover art from your lists. Each pick opens in Seanime, and says which episode to continue on if you've started it.
- **Tray menu:** open a random anime or manga, and change the options without leaving the page you're on.
- **12 modes:** Surprise me, Highly rated, Quick watch, Weekend watch, Long journey, Almost finished, 90s classics and more.
- **Filters:** list, season, score, year, genre, format and episode count. Click a genre once to require it, twice to exclude it.
- **Your picks** line up in order as numbered cards. Click one to open it up. Show 5 or 10 per page. They're skipped on later spins unless you turn that off.

<img src="images/tray.png" width="760" alt="The tray menu, with options on the left and numbered picks on the right">

## Install

You need Seanime 3.4 or newer and an AniList login.

1. In Seanime, open **Extensions** and click **Add extensions**.
2. Paste this link and install it:

   ```
   https://raw.githubusercontent.com/curoshi/Seanime-headspin/main/spin-wheel.json
   ```

3. Find Headspin under "Permissions required" and click **Grant**.
4. Optional: click **Tray Plugins** in the sidebar and pin Headspin.

Updates show up under **Check for updates** on the same page.

To install it by hand instead, put [`spin-wheel.json`](spin-wheel.json) in the `extensions` folder inside Seanime's data folder (on Windows, usually `%APPDATA%\Seanime\extensions`), keep the file name, and restart Seanime.

## Permissions

| Permission | Why |
| --- | --- |
| AniList | Read your lists. The plugin never changes them |
| Storage | Remember your options and recent picks |

It makes no network requests of its own.

## Changing it

The code is in `src`:

- `plugin.js`: the plugin itself, including the tray menu
- `page.html`: the Spin page
- `rules.js`: modes and filters, shared by both

Run `node build.js` to rebuild `spin-wheel.json`. It needs Node and nothing else.

## Credits

Made by [curoshi](https://github.com/curoshi) with help from [Claude](https://claude.ai).
