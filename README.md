<p align="center">
  <img src="images/banner.png" alt="Headspin. Spin a wheel or flip a card to find your next anime or manga in Seanime.">
</p>

<p align="center">
  <a href="https://curoshi.github.io/Seanime-headspin/"><b>Use it in your browser</b></a> &nbsp;·&nbsp;
  <a href="#install"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#cards">Cards</a> &nbsp;·&nbsp;
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#in-the-tray">Tray</a> &nbsp;·&nbsp;
  <a href="#modes">Modes</a> &nbsp;·&nbsp;
  <a href="#questions">Questions</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">What's new</a>
</p>

Can't decide what to watch? Headspin is a plugin for [Seanime](https://seanime.app) that picks something for you, from your own lists or from everything on AniList. Set a mood, spin the wheel or draw a card, and open what you land on.

<p align="center">
  <img src="images/demo.webp" alt="The wheel spins, lands on a title, and the pick slides in beside it">
</p>

## On the web

No Seanime? Use it at **[curoshi.github.io/Seanime-headspin](https://curoshi.github.io/Seanime-headspin/)**, on a phone too.

| | |
| --- | --- |
| **AniList** | Type your username. Your list has to be public. |
| **MyAnimeList** | Download your list from [MyAnimeList's export page](https://myanimelist.net/panel.php?go=export) and add the file. |
| **No account** | Pick from everything on AniList. |

Your picks and options stay in your browser.

## Install

You need Seanime 3.4 or newer, logged in to AniList.

1. In Seanime, open **Extensions** and click **Add extensions**.
2. Paste this link and install it:

   ```
   https://raw.githubusercontent.com/curoshi/Seanime-headspin/main/spin-wheel.json
   ```

3. Find Headspin under "Permissions required" and click **Grant**.
4. Open **Headspin** in the sidebar and spin.

New versions show up under **Check for updates** on the same page. Reload Seanime after you update.

<details>
<summary>Install it by hand instead</summary>

<br>

Download [`spin-wheel.json`](spin-wheel.json) and put it in the `extensions` folder inside Seanime's data folder. On Windows that's usually `%APPDATA%\Seanime\extensions`. Keep the file name, then restart Seanime.

</details>

## Cards

Switch from **Wheel** to **Cards** at the top of the page. The deck shuffles, then you pick one from the fan, or get 5 or 10 dealt out to flip in any order. Prefer to sit back? Set **Flip** to **For me**.

<p align="center">
  <img src="images/cards.webp" alt="A deck shuffles and fans out, one card is flipped, then five are dealt and flipped one by one">
</p>

Scores decide the rarity:

| Legendary | Epic | Rare | Common |
| :---: | :---: | :---: | :---: |
| 85 and up | 78 to 84 | 70 to 77 | Below 70, or no score |

## Features

<p align="center">
  <img src="images/wheel.png" alt="The Headspin page, with the wheel, numbered picks and options">
</p>

**Picking**

| | |
| --- | --- |
| **1, 5 or 10 at once** | The first spin is full length and the rest fly by. **Skip** jumps to the end. |
| **Up to 30 titles** | Put 5, 10, 15, 20 or 30 on the wheel or in the deck. |
| **No repeats** | A title comes off once you land on it. When they run out, a new wheel is dealt. |
| **Favor higher rated** | Optional. Better-rated titles get bigger slices, and the size of a slice is its real chance. On **A little**, a 90 is about 3 times as likely as a 60. On **A lot**, about 8 times. |
| **Tick sounds** | Off by default. Turn them on with the speaker button. |

**Choosing what's on it**

| | |
| --- | --- |
| **My lists or everything** | Pick from your own lists, or from everything on AniList, with or without the titles you already have. |
| **13 modes** | From a quick watch to a long journey. See the [full list](#modes). |
| **Filters** | List, season, score, year, format, length and genre. Click a genre once to require it, twice to exclude it. |
| **Presets** | Save a set of filters under a name and bring it back in one click. |
| **Your kind of score** | Show scores out of 100, 10 or 5. |
| **Manga too** | Switch tabs and spin for something to read. |

**After you land**

| | |
| --- | --- |
| **Numbered picks** | They line up in the order you got them. Click one to open it up. |
| **Continue where you left off** | If you've started a show, the button tells you which episode is next. |
| **Sequel check** | Land on a season 2 without finishing season 1 and it tells you where to start. |
| **Past lists** | **Clear** starts over and keeps your old picks, so you can swap back to them. |

## In the tray

Pick something from any page in Seanime. **Random anime** takes you straight to it, and **Just pick one** adds it to your list so you can keep going. Your presets and filters are there too, with a count of what's left to pick from.

<p align="center">
  <img src="images/tray.png" width="760" alt="The tray menu, with options on the left and numbered picks on the right">
</p>

To keep it handy, click **Tray Plugins** in the sidebar and pin Headspin. If the tray is all you need, you can hide the sidebar button under **Advanced**.

<p align="center"><sub>The titles and artwork in these pictures are made up.</sub></p>

## Modes

| Mode | What it picks from |
| --- | --- |
| Anything | Everything that passes your filters |
| Surprise me | Titles you haven't started, scored 75 or higher |
| Hidden gems | Scored 75 or higher, and on few people's lists |
| Highly rated | Scored 80 or higher |
| Poorly rated | Scored below 60 |
| Quick watch | 2.5 hours or less left, or 15 chapters or fewer |
| Weekend watch | 2.5 to 12 hours left, or 16 to 80 chapters |
| Long journey | More than 12 hours or 80 chapters left |
| Almost finished | Started, with a quarter or less to go (your lists only) |
| Newest | Released this year or last year |
| 90s classics | From the 1990s, scored 70 or higher |
| 2000s classics | From the 2000s, scored 70 or higher |
| Gathering dust | On your list for over a year (your lists only) |

## Questions

<details>
<summary><b>Does it work on my phone?</b></summary>

<br>

Yes, at [curoshi.github.io/Seanime-headspin](https://curoshi.github.io/Seanime-headspin/), or by opening Seanime in your phone's browser. It doesn't work in the Tenji app, which can't show plugin pages.

</details>

<details>
<summary><b>It went blank after an update. What now?</b></summary>

<br>

Reload Seanime. It closes a plugin's page during an update and doesn't open it again. If Headspin is still missing, look under "Permissions required" in **Extensions** and click **Grant**.

</details>

<details>
<summary><b>Why does it say nothing matches?</b></summary>

<br>

Only **Planning** is turned on at first. Click **All** under your lists, switch to **Everything**, loosen a filter, or click **Reset all options**.

</details>

<details>
<summary><b>I landed on everything. How do I start over?</b></summary>

<br>

Click **Put them back** or **Clear**. Your picks are saved under **Past lists**.

</details>

<details>
<summary><b>Does it change my AniList?</b></summary>

<br>

No, it only reads it. It needs two permissions:

| Permission | Why |
| --- | --- |
| AniList | To read your lists, search for titles and look for earlier seasons |
| Storage | To remember your options and picks |

Everything it saves stays in Seanime. Cover art loads from AniList, like it does in the rest of the app.

</details>

Found a bug or have an idea? [Open an issue](https://github.com/curoshi/Seanime-headspin/issues).

## Build it yourself

The code is in `src`:

- `plugin.js` is the plugin, including the tray menu
- `page.html` is the page with the wheel and cards
- `rules.js` has the modes, filters and odds, shared by both
- `site.js` and `site.html` turn it into the website, built into `docs`

Run `node build.js` to rebuild `spin-wheel.json` and `docs`. You only need Node.

To host the website from your own copy, open **Settings**, then **Pages**, and deploy from the `main` branch and the `/docs` folder.

## Credits

Made by [curoshi](https://github.com/curoshi) with help from [Claude](https://claude.ai). Inspired by [spin.moe](https://spin.moe).
