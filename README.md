<p align="center">
  <img src="images/banner.png" alt="Headspin. Spin a wheel to pick your next anime or manga in Seanime.">
</p>

<p align="center">
  <a href="#install"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#modes">Modes</a> &nbsp;·&nbsp;
  <a href="#permissions">Permissions</a> &nbsp;·&nbsp;
  <a href="#build-it-yourself">Build it yourself</a>
</p>

Can't decide what to watch? Headspin is a plugin for [Seanime](https://seanime.app) that picks something from your own AniList lists. Set a mood, spin the wheel, and open what it lands on.

<p align="center">
  <img src="images/demo.webp" alt="The wheel spins, lands on a title, and the pick slides in beside it">
</p>

## Install

You need Seanime 3.4 or newer, logged in to AniList.

1. In Seanime, open **Extensions** and click **Add extensions**.
2. Paste this link and install it:

   ```
   https://raw.githubusercontent.com/curoshi/Seanime-headspin/main/spin-wheel.json
   ```

3. Find Headspin under "Permissions required" and click **Grant**.
4. Open **Headspin** in the sidebar and spin.

New versions show up under **Check for updates** on the same page.

<details>
<summary>Install it by hand instead</summary>

<br>

Download [`spin-wheel.json`](spin-wheel.json) and put it in the `extensions` folder inside Seanime's data folder. On Windows that's usually `%APPDATA%\Seanime\extensions`. Keep the file name, then restart Seanime.

</details>

## Features

| | |
| --- | --- |
| **A wheel of cover art** | Every slice is a title from your lists. Put 5, 10, 15, 20 or 30 on it, and press **Skip** if you can't wait for it to stop. |
| **Picks that line up** | Each one is numbered in the order you pulled it. Click any of them to open it up. |
| **Picks up where you left off** | If you've started a show, the button tells you which episode is next. |
| **Sequel check** | Land on a season 2 without finishing season 1 and it tells you where to start. |
| **12 modes** | From a quick watch to a long journey. See the [full list](#modes). |
| **Filters** | List, season, score, year, format, length and genre. Click a genre once to require it, twice to exclude it. |
| **Spin for 1, 5 or 10** | The first spin is full length and the rest fly by, then you see the whole pull together. |
| **Presets** | Save a set of filters under a name and bring it back in one click, from the wheel or the tray. |
| **Favor higher rated** | Optional. Better-rated titles get bigger slices, so you can see the odds. |
| **Tick sounds** | Off by default. Turn them on with the speaker button and the wheel clicks as it slows down. |
| **Or draw cards** | Switch to **Cards** for a deck that shuffles, fans out and lets you flip one, or deals 5 or 10 at once. Scores decide the rarity: Common, Rare, Epic or Legendary. |
| **No repeats** | A title comes off the wheel once you land on it, so the wheel shrinks as you go. When it's used up, the next one is dealt. |
| **Lists you can swap** | **Clear** puts everything back on the wheel and saves your picks under **Past lists**, so you can switch back to them. |
| **Manga too** | Switch tabs and spin for something to read. |

<p align="center">
  <img src="images/wheel.png" alt="The Headspin page, with the wheel, numbered picks and options">
</p>

### As cards

<p align="center">
  <img src="images/cards.webp" alt="A deck shuffles and fans out, one card is flipped, then five are dealt and turned over">
</p>

### In the tray

Open a random anime or manga from any page, without going to the wheel. To keep it handy, click **Tray Plugins** in the sidebar and pin Headspin. If the tray is all you need, you can hide the sidebar button under **Advanced**.

<p align="center">
  <img src="images/tray.png" width="760" alt="The tray menu, with options on the left and numbered picks on the right">
</p>

<p align="center"><sub>The titles and artwork in these pictures are made up.</sub></p>

## Modes

| Mode | What it picks from |
| --- | --- |
| Anything | Everything that passes your filters |
| Surprise me | Titles you haven't started, scored 75 or higher |
| Highly rated | Scored 80 or higher |
| Poorly rated | Scored below 60 |
| Quick watch | 2.5 hours or less left, or 15 chapters or fewer |
| Weekend watch | 2.5 to 12 hours left, or 16 to 80 chapters |
| Long journey | More than 12 hours or 80 chapters left |
| Almost finished | Started, with a quarter or less to go |
| Newest | Released this year or last year |
| 90s classics | From the 1990s, scored 70 or higher |
| 2000s classics | From the 2000s, scored 70 or higher |
| Gathering dust | On your list for over a year |

## Permissions

| Permission | Why |
| --- | --- |
| AniList | To read your lists and look for earlier seasons. Headspin never changes them. |
| Storage | To remember your options and picks. |

It makes no network requests of its own.

## Build it yourself

The code is in `src`:

- `plugin.js` is the plugin, including the tray menu
- `page.html` is the wheel page
- `rules.js` has the modes and filters, shared by both

Run `node build.js` to rebuild `spin-wheel.json`. You only need Node.

## Credits

Made by [curoshi](https://github.com/curoshi) with help from [Claude](https://claude.ai). Inspired by [spin.moe](https://spin.moe).
