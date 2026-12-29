// Shared by the wheel page and the tray button, so both pick from the same titles.
const Rules = (() => {
    const left = (m) => {
        if (!m.total) return null
        const again = m.list === "COMPLETED" || m.list === "REPEATING"
        return Math.max(0, m.total - (again ? 0 : m.progress))
    }
    const leftMinutes = (m) => { const n = left(m); return n && m.minutes ? n * m.minutes : null }
    const thisYear = () => new Date().getFullYear() // asked each time, since Seanime can stay open over New Year
    const GEM = { ANIME: 20000, MANGA: 10000 } // fewer people than this makes it a hidden gem
    const modes = {
        any: () => true,
        surprise: (m) => m.score >= 65 && !m.progress, // dealt with mix(), which is what makes it different
        // Well liked, but on few people's lists. "fans" is null when that isn't known yet.
        hidden: (m, manga) => m.score >= 75 && m.fans !== null && m.fans < GEM[manga ? "MANGA" : "ANIME"],
        high: (m) => m.score >= 80,
        low: (m) => m.score > 0 && m.score < 60,
        quick: (m, manga) => { const n = manga ? left(m) : leftMinutes(m); return n > 0 && n <= (manga ? 15 : 150) },
        weekend: (m, manga) => manga ? left(m) > 15 && left(m) <= 80 : leftMinutes(m) > 150 && leftMinutes(m) <= 720,
        long: (m, manga) => manga ? left(m) > 80 : leftMinutes(m) > 720,
        // The show itself is almost over: still airing, with 6 or more episodes out and at least half its run.
        almost: (m, manga) => !manga && m.release === "RELEASING" && m.total > 0 && m.aired >= 6 && m.aired >= m.total / 2,
        new: (m) => m.year >= thisYear() - 1,
        "90s": (m) => m.year >= 1990 && m.year < 2000 && m.score >= 70,
        "00s": (m) => m.year >= 2000 && m.year < 2010 && m.score >= 70,
        dusty: (m) => m.added > 0 && m.added < Date.now() / 1000 - 31536000,
    }
    // "dusty" needs your own lists, and only anime says how many episodes are out.
    const modeFits = (S, mode) => !(mode === "dusty" && S.from === "all") && !(mode === "almost" && S.type === "MANGA")
    const genres = ["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"]
    const formatsFor = (type) => (type === "MANGA" ? ["MANGA", "NOVEL", "ONE_SHOT"] : ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"])
    const lists = [["CURRENT", "Watching", "Reading"], ["PLANNING", "Planning"], ["PAUSED", "Paused"], ["COMPLETED", "Completed"], ["DROPPED", "Dropped"], ["REPEATING", "Repeating"]]
    const formats = { TV: "TV", TV_SHORT: "TV short", MOVIE: "Movie", SPECIAL: "Special", OVA: "OVA", ONA: "ONA", MUSIC: "Music", MANGA: "Manga", NOVEL: "Novel", ONE_SHOT: "One-shot" }
    const checks = [["avoidRecent", "Don't land on the same title twice"], ["finishedOnly", "Only finished releases"], ["unreleased", "Include titles that aren't out yet"], ["adult", "Include adult titles"]]
    const toggle = (list, key) => (list.includes(key) ? list.filter((x) => x !== key) : list.concat(key))
    // Genres go: off, required, excluded, off.
    const cycleGenre = (S, g) => {
        if (S.need.includes(g)) { S.need = toggle(S.need, g); S.ban = S.ban.concat(g) }
        else if (S.ban.includes(g)) S.ban = toggle(S.ban, g)
        else S.need = S.need.concat(g)
    }
    const genreSummary = (S) => S.need.concat(S.ban.map((g) => "not " + g)).join(", ") || "All genres"
    // The line of facts under a title, and what its button should say.
    const duration = (min) => {
        const h = Math.floor(min / 60), rest = min % 60
        return h ? h + "h" + (rest ? " " + rest + "m" : "") : rest + "m"
    }
    // Scores are always kept as 0 to 100. "as" is only how they are shown and typed: out of 100, 10 or 5.
    const scales = [100, 10, 5]
    const showScore = (n, as) => String(Math.round(n * as) / 100)
    const readScore = (v, as) => Math.min(100, Math.max(0, Math.round(v * 10000 / as) / 100))
    // Scores are shown on their own, next to these.
    const scoreColor = (n) => (n >= 82 ? "#a5b4fc" : n >= 70 ? "#57a181" : n >= 60 ? "#a0b974" : n >= 40 ? "#9d8741" : "#b45d5d") // the colors Seanime gives community scores
    const facts = (m, manga) => {
        const season = seasons.find((x) => x[0] === m.season)
        const started = m.progress > 0 && m.list !== "COMPLETED"
        const time = leftMinutes(m)
        return [
            formats[m.format] || m.format,
            season && m.year ? season[1] + " " + m.year : m.year,
            !manga && m.release === "RELEASING" && m.total && m.aired > 0 && m.aired < m.total ? m.aired + " of " + m.total + " episodes out" : m.total ? m.total + (manga ? " chapter" : " episode") + (m.total === 1 ? "" : "s") : "",
            time ? duration(time) + (started ? " left" : "") : "",
        ].filter(Boolean).join(" \u00b7 ")
    }
    const openLabel = (m, manga) => {
        const out = m.aired || m.total // for a show still airing, only count episodes that are out
        const next = m.progress > 0 && m.list !== "COMPLETED" && (!out || m.progress < out)
        return next ? "Continue on " + (manga ? "Ch " : "Ep ") + (m.progress + 1) : "Open"
    }
    const seasons = [["ANY", "Any"], ["WINTER", "Winter"], ["SPRING", "Spring"], ["SUMMER", "Summer"], ["FALL", "Fall"]]
    const setSeason = (S, season) => { S.season = seasons.some((x) => x[0] === season) ? season : "ANY" }
    const wheelSizes = [5, 10, 15, 20, 30]
    const pullSizes = [1, 5, 10]
    // How much higher scores are favored. The number is how many times likelier a 90 is than a 60.
    const favors = [["off", "Off", 1], ["some", "A little", 3], ["lots", "A lot", 8]]
    const weight = (m, S) => {
        const times = (favors.find((f) => f[0] === S.favor) || favors[0])[2]
        const score = Math.min(100, Math.max(40, m.score || 70)) // no score counts as average
        return Math.pow(times, (score - 60) / 30)
    }
    // Picks "n" different titles, each with a chance to match its weight. "random" gives 0 up to 1.
    const draw = (items, n, S, random) => {
        const left = items.map((m) => ({ m: m, w: weight(m, S) }))
        const out = []
        while (out.length < n && left.length) {
            let at = random() * left.reduce((sum, x) => sum + x.w, 0)
            let i = 0
            while (i < left.length - 1 && at >= left[i].w) at -= left[i++].w
            out.push(left.splice(i, 1)[0].m)
        }
        return out
    }
    // Picks "n" titles that are as different from each other as possible, by decade, format and genre.
    const mix = (items, n, random) => {
        const left = items.map((m) => ({ m: m, luck: random() }))
        const out = [], had = {}
        const traits = (m) => ["y" + Math.floor((m.year || 0) / 10), "f" + m.format].concat(m.genres)
        const count = (keys) => keys.reduce((sum, k) => sum + (had[k] || 0), 0) / keys.length
        while (out.length < n && left.length) {
            let best = 0, least = Infinity
            left.forEach((x, i) => {
                const keys = traits(x.m)
                const same = count(keys.slice(0, 1)) * 2 + count(keys.slice(1, 2)) + (keys.length > 2 ? count(keys.slice(2)) * 2 : 0) + x.luck
                if (same < least) { least = same; best = i }
            })
            const m = left.splice(best, 1)[0].m
            traits(m).forEach((k) => { had[k] = (had[k] || 0) + 1 })
            out.push(m)
        }
        return out
    }
    // Only titles that haven't been started are worth checking for an earlier season.
    const mayNeedPrequel = (m) => !!m && !m.progress && !["CURRENT", "COMPLETED", "REPEATING"].includes(m.list)
    const defaults = () => ({
        type: "ANIME", mode: "any", season: "ANY", favor: "off", from: "mine", skipMine: true, lists: ["PLANNING"], formats: [], need: [], ban: [],
        scoreMin: null, scoreMax: null, yearMin: null, yearMax: null, lenMin: null, lenMax: null,
        perPage: 5, wheelSize: 20, pulls: 1, sound: false, style: "wheel", flip: "self", motion: "full", scoreAs: 100, avoidRecent: true, finishedOnly: false, unreleased: false, adult: false,
    })
    // Fill in saved settings, ignoring anything of the wrong shape.
    const restore = (saved) => {
        const S = defaults()
        Object.keys(S).forEach((k) => {
            const v = saved ? saved[k] : undefined
            const fits = S[k] === null ? v === null || (typeof v === "number" && isFinite(v)) // score, year and length limits
                : typeof v === typeof S[k] && v !== null && Array.isArray(v) === Array.isArray(S[k])
            if (fits) S[k] = v
        })
        if (S.type !== "MANGA") S.type = "ANIME"
        if (!modes[S.mode]) S.mode = "any"
        if (S.from !== "all") S.from = "mine"
        setFrom(S, S.from)
        setSeason(S, S.season)
        S.perPage = S.perPage === 10 ? 10 : 5
        if (!wheelSizes.includes(S.wheelSize)) S.wheelSize = 20
        if (!favors.some((f) => f[0] === S.favor)) S.favor = "off"
        if (S.flip !== "auto") S.flip = "self"
        if (!["full", "minimal", "off"].includes(S.motion)) S.motion = "full"
        if (!scales.includes(S.scoreAs)) S.scoreAs = 100
        if (S.style !== "cards") S.style = "wheel"
        if (!pullSizes.includes(S.pulls)) S.pulls = 1
        return S
    }
    // Pick from "mine", which is your lists, or "all" of AniList.
    const setFrom = (S, from) => {
        S.from = from === "all" ? "all" : "mine"
        if (!modeFits(S, S.mode)) S.mode = "any"
    }
    // Every list at once, or back to just Planning.
    const allLists = (S) => lists.every((l) => S.lists.includes(l[0]))
    const toggleAll = (S) => { S.lists = allLists(S) ? ["PLANNING"] : lists.map((l) => l[0]) }
    const setMode = (S, mode) => {
        S.mode = modes[mode] && modeFits(S, mode) ? mode : "any"
        if (S.mode === "almost") S.finishedOnly = false // these are still airing
    }
    // Presets hold the filters only, not things like the wheel size.
    const FILTERS = ["from", "skipMine", "mode", "season", "favor", "lists", "formats", "need", "ban", "scoreMin", "scoreMax", "yearMin", "yearMax", "lenMin", "lenMax"].concat(checks.map((c) => c[0]))
    const PRESET_LIMIT = 12
    const filtersOf = (S) => {
        const f = {}
        FILTERS.forEach((k) => { f[k] = Array.isArray(S[k]) ? S[k].slice() : S[k] })
        return f
    }
    const useFilters = (S, filters) => {
        const clean = restore(filters) // anything missing or odd goes back to its default
        FILTERS.forEach((k) => { S[k] = clean[k] })
    }
    // Whether two sets of filters mean the same thing, whatever order things were clicked in.
    const sameFilters = (one, two) => {
        const a = restore(one), b = restore(two) // so presets from older versions still compare properly
        const flat = (v) => JSON.stringify(Array.isArray(v) ? v.slice().sort() : v)
        return FILTERS.every((k) => flat(a[k]) === flat(b[k]))
    }
    // Formats and lengths mean different things for anime and manga, so they reset.
    const setType = (S, type) => {
        if (S.type === type) return
        S.type = type
        S.formats = []; S.lenMin = S.lenMax = null
        if (!modeFits(S, S.mode)) S.mode = "any"
    }
    const within = (v, lo, hi) => (lo === null && hi === null) || (v !== null && (lo === null || v >= lo) && (hi === null || v <= hi))
    const matches = (m, S) => (S.from === "all" ? !S.skipMine || !m.list : S.lists.includes(m.list))
        && (S.adult || !m.adult)
        && (S.unreleased || m.release !== "NOT_YET_RELEASED")
        && (!S.finishedOnly || m.release === "FINISHED")
        && (!S.formats.length || S.formats.includes(m.format))
        && (S.type === "MANGA" || S.season === "ANY" || m.season === S.season) // manga has no season
        && within(m.score, S.scoreMin, S.scoreMax)
        && within(m.year, S.yearMin, S.yearMax)
        && within(m.total, S.lenMin, S.lenMax)
        && S.need.every((g) => m.genres.includes(g))
        && !S.ban.some((g) => m.genres.includes(g))
        && modes[S.mode](m, S.type === "MANGA")
    // Everything that changes what a search of AniList finds.
    const searchKey = (S) => JSON.stringify([S.type, S.mode, S.season, S.formats.slice().sort(), S.need.slice().sort(), S.ban.slice().sort(), S.scoreMin, S.scoreMax, S.yearMin, S.yearMax, S.lenMin, S.lenMax, S.finishedOnly, S.unreleased, S.adult])
    // Titles that need their popularity looked up before Hidden gems can tell.
    const needFans = (items, S) => (S.mode !== "hidden" || S.from === "all" ? [] : matching(items, Object.assign({}, S, { mode: "any" })).filter((m) => m.score >= 75 && m.fans === null))
    const HISTORY_LIMIT = 2000
    const matching = (items, S) => items.filter((m) => matches(m, S))
    // Titles that can still be picked. "used" is what was landed on or removed since the last Clear.
    const pool = (items, S, used) => {
        if (!S.avoidRecent) return matching(items, S)
        const gone = new Set(used.filter((h) => h.type === S.type).map((h) => h.id))
        return matching(items, S).filter((m) => !gone.has(m.id))
    }
    return { scoreColor, GEM, modeFits, genres, formatsFor, setFrom, allLists, toggleAll, searchKey, needFans, HISTORY_LIMIT, left, leftMinutes, thisYear, wheelSizes, pullSizes, favors, weight, draw, mix, mayNeedPrequel, defaults, restore, lists, formats, checks, toggle, cycleGenre, genreSummary, scales, showScore, readScore, facts, openLabel, seasons, setSeason, setMode, setType, PRESET_LIMIT, filtersOf, useFilters, sameFilters, matching, pool }
})()
