function init() {
    $ui.register((ctx) => {
        // Everything lives inside this callback: Seanime runs it in its own isolated context.
        const PAGE = __PAGE__

        __RULES__
        const ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/></svg>`
        // Seanime only shows pictures whose address ends in an image extension, hence "#.png".
        const ICON_URL = "__ICON__"

        const view = ctx.newWebview({
            slot: "screen",
            fullWidth: true,
            autoHeight: true,
            // The page and its frame must both be dark, or the browser paints white behind it.
            style: "min-height: 640px; color-scheme: dark",
            sidebar: { label: "Headspin", icon: ICON },
        })
        view.setContent(() => PAGE)

        // Values from Seanime can be wrapped Go pointers, so convert before comparing.
        const str = (v) => (v === undefined || v === null ? "" : String(v))
        const num = (v) => {
            if (v === undefined || v === null) return null
            const n = Number(v)
            return isNaN(n) ? null : n
        }
        const mediaType = (v) => (str(v) === "MANGA" ? "MANGA" : "ANIME")

        // Messages are sent as JSON text. Seanime drops plain objects when no AniList token is set.
        const send = (event, data) => view.channel.send(event, JSON.stringify(data))

        function load(key, fallback) {
            try {
                const raw = $storage.get(key)
                const value = raw ? JSON.parse(str(raw)) : fallback
                if (value === null || value === undefined || (fallback !== null && (typeof value !== typeof fallback || Array.isArray(value) !== Array.isArray(fallback)))) return fallback // damaged
                return value
            } catch (e) {
                return fallback
            }
        }

        function save(key, value) {
            try {
                $storage.set(key, JSON.stringify(value))
            } catch (e) {
                console.error("Could not save " + key, e)
            }
        }

        function plainText(html) {
            const text = str(html)
                .replace(/<br\s*\/?>/gi, "\n")
                .replace(/<[^>]*>/g, "")
                .replace(/&quot;/g, "\"")
                .replace(/&#0?39;|&rsquo;/g, "'")
                .replace(/&mdash;/g, "\u2014")
                .replace(/&nbsp;/g, " ")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&amp;/g, "&")
                .replace(/\n{2,}/g, "\n")
                .trim()
            return text.length > 700 ? text.slice(0, 700).trim() + "\u2026" : text
        }

        const titleOf = (t) => str(t.userPreferred) || str(t.english) || str(t.romaji) || str(t.native) || "Untitled"
        // A release date as one number, like 20201003, or null when the year isn't known.
        const dateOf = (d) => (d && num(d.year) ? num(d.year) * 10000 + (num(d.month) || 0) * 100 + (num(d.day) || 0) : null)

        const fansOf = {} // how many people have a title listed, once looked up
        function toItem(entry, type) {
            const m = entry.media
            const title = m.title || {}
            const cover = m.coverImage || {}
            const start = m.startDate || {}
            const genres = []
            const rawGenres = m.genres || []
            for (let i = 0; i < rawGenres.length; i++) genres.push(str(rawGenres[i]))
            return {
                id: num(m.id),
                title: titleOf(title),
                cover: str(cover.large) || str(cover.extraLarge) || str(cover.medium),
                color: str(cover.color),
                mal: num(m.idMal),
                banner: str(m.bannerImage),
                format: str(m.format),
                release: str(m.status),
                season: str(m.season),
                year: num(m.seasonYear) || num(start.year),
                date: dateOf(start),
                score: num(m.meanScore),
                fans: num(m.popularity) !== null ? num(m.popularity) : fansOf[num(m.id)] === undefined ? null : fansOf[num(m.id)],
                total: num(type === "MANGA" ? m.chapters : m.episodes),
                minutes: type === "MANGA" ? null : num(m.duration),
                genres: genres,
                adult: str(m.isAdult) === "true",
                list: str(entry.status),
                progress: num(entry.progress) || 0,
                aired: m.nextAiringEpisode ? num(m.nextAiringEpisode.episode) - 1 : null,
                added: num(entry.createdAt),
                synopsis: plainText(m.description),
            }
        }

        // Returns null when there is no list, which means the user isn't logged in.
        function readItems(collection, type) {
            const root = collection && collection.MediaListCollection
            if (!root) return null
            const seen = {}
            const items = []
            const lists = root.lists || []
            for (let i = 0; i < lists.length; i++) {
                const entries = (lists[i] && lists[i].entries) || []
                for (let j = 0; j < entries.length; j++) {
                    const entry = entries[j]
                    if (!entry || !entry.media) continue
                    const id = str(entry.media.id)
                    if (seen[id]) continue // custom lists repeat titles
                    seen[id] = true
                    items.push(toItem(entry, type))
                }
            }
            return items
        }

        // ---- Picks ----
        // "history" is the current list, newest first. "removed" are picks taken off that list, which
        // stay off the wheel. "past" are earlier lists, saved whenever one is cleared.
        const PAST_LIMIT = 20
        const used = () => load("history", []).concat(load("removed", []))
        const sendLists = (dealAgain) => send("lists", { history: load("history", []), removed: load("removed", []), past: load("past", []), dealAgain: dealAgain })

        function remember(pick) {
            const history = load("history", []).filter((h) => !(h.id === pick.id && h.type === pick.type))
            history.unshift(pick)
            save("history", history.slice(0, Rules.HISTORY_LIMIT))
        }
        // Moves the current list of one type to the past lists and starts an empty one.
        function clearPicks(type) {
            const mine = (x) => x.type === type
            const other = (x) => x.type !== type
            const history = load("history", [])
            const removed = load("removed", [])
            const picks = history.filter(mine)
            if (picks.length) {
                const now = Date.now()
                const past = load("past", [])
                past.unshift({ id: type + now, at: now, type: type, picks: picks, removed: removed.filter(mine) })
                save("past", past.slice(0, PAST_LIMIT))
            }
            save("history", history.filter(other))
            save("removed", removed.filter(other))
        }

        function sendList(type, fresh) {
            try {
                const collection = type === "MANGA"
                    ? $anilist.getRawMangaCollection(fresh)
                    : $anilist.getRawAnimeCollection(fresh)
                const items = readItems(collection, type)
                if (!items) {
                    send("list", { type: type, error: "No AniList list found. Log in to AniList in Seanime, then refresh." })
                    return
                }
                send("list", { type: type, items: items })
            } catch (e) {
                console.error("Could not load the list", e)
                send("list", { type: type, error: "Could not load your list from AniList. Try refreshing in a moment." })
            }
        }

        // Your lists, or null when they can't be read, like when nobody is logged in.
        function myItems(type) {
            try {
                return readItems(type === "MANGA" ? $anilist.getRawMangaCollection(false) : $anilist.getRawAnimeCollection(false), type)
            } catch (e) {
                console.error("Could not read the list", e)
                return null
            }
        }

        // ---- All of AniList ----
        const FIELDS = "id idMal title { userPreferred english romaji native } coverImage { extraLarge large medium color } bannerImage format status(version: 2) season seasonYear "
            + "startDate { year month day } meanScore popularity episodes chapters duration genres isAdult description nextAiringEpisode { episode }"
        const known = {} // titles found by searching, by type and id
        const problem = (e) => (e && e.shown ? str(e.message) : "Couldn't search AniList. Try again in a moment.")

        // Seanime answers right away. The website answers later.
        function ask(query, variables, done) {
            if ($anilist.askLater) return $anilist.askLater(query, variables, done)
            let data = null
            try {
                data = $anilist.customQuery({ query: query, variables: variables }, "")
            } catch (e) {
                console.error("AniList search failed", e)
                return done(e, null)
            }
            done(null, data)
        }
        // One page of titles. "args" maps each search option to its GraphQL type and value.
        function askPage(args, page, fields, done) {
            const names = Object.keys(args)
            const query = "query ($page: Int" + names.map((n) => ", $" + n + ": " + args[n][0]).join("") + ") { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } media("
                + names.map((n) => n + ": $" + n).join(", ") + ") { " + fields + " } } }"
            const variables = { page: page }
            names.forEach((n) => { variables[n] = args[n][1] })
            ask(query, variables, (e, data) => {
                if (e) return done(e)
                const root = (data && data.Page) || {}
                const raw = root.media || []
                const media = []
                for (let i = 0; i < raw.length; i++) if (raw[i]) media.push(raw[i])
                done(null, media, str(root.pageInfo && root.pageInfo.hasNextPage) === "true")
            })
        }
        // Turns the filters into search options, a little loosely. The exact check is done on what comes back.
        function searchArgs(S) {
            const manga = S.type === "MANGA"
            const args = { type: ["MediaType", S.type] }
            const over = (name, v) => { if (!args[name] || v > args[name][1]) args[name] = [name.indexOf("startDate") === 0 ? "FuzzyDateInt" : "Int", v] }
            const under = (name, v) => { if (!args[name] || v < args[name][1]) args[name] = [name.indexOf("startDate") === 0 ? "FuzzyDateInt" : "Int", v] }
            const scoreFrom = (n) => over("averageScore_greater", Math.max(0, n - 7))
            const scoreTo = (n) => under("averageScore_lesser", n + 7)
            const yearFrom = (y) => over("startDate_greater", (y - 1) * 10000 + 1100) // winter shows can start in December
            const yearTo = (y) => under("startDate_lesser", (y + 1) * 10000 + 101)
            const longer = (n) => over(manga ? "chapters_greater" : "episodes_greater", n)
            const shorter = (n) => under(manga ? "chapters_lesser" : "episodes_lesser", n)
            let share = 1 // a guess at how much of AniList is left, to know how many pages there may be
            const mode = {
                surprise: () => { scoreFrom(65); share *= .6 },
                hidden: () => { scoreFrom(75); under("popularity_lesser", Rules.GEM[S.type]); share *= .15 },
                high: () => { scoreFrom(80); share *= .12 },
                low: () => { scoreTo(59); share *= .3 },
                quick: () => { shorter(manga ? 16 : 31); share *= .6 },
                weekend: () => { longer(manga ? 15 : 0); shorter(manga ? 81 : 145); share *= .5 },
                long: () => { longer(manga ? 80 : 12); share *= .2 },
                almost: () => { args.status = ["MediaStatus", "RELEASING"]; longer(5); share = .01 },
                new: () => { yearFrom(Rules.thisYear() - 1); share *= .12 },
                "90s": () => { yearFrom(1990); yearTo(1999); scoreFrom(70); share *= .05 },
                "00s": () => { yearFrom(2000); yearTo(2009); scoreFrom(70); share *= .12 },
            }[S.mode]
            if (mode) mode()
            // Skips entries hardly anyone has listed, which are mostly ads, clips and placeholders.
            over("popularity_greater", S.mode === "hidden" || S.mode === "low" ? 300 : manga ? 500 : 1000)
            if (S.scoreMin !== null) { scoreFrom(S.scoreMin); share *= S.scoreMin > 70 ? .3 : 1 }
            if (S.scoreMax !== null) scoreTo(S.scoreMax)
            if (S.yearMin !== null) { yearFrom(S.yearMin); share *= .5 }
            if (S.yearMax !== null) { yearTo(S.yearMax); share *= .5 }
            if (S.lenMin !== null) longer(S.lenMin - 1)
            if (S.lenMax !== null) shorter(S.lenMax + 1)
            if (!manga && S.season !== "ANY") { args.season = ["MediaSeason", S.season]; share *= .25 }
            if (S.formats.length) { args.format_in = ["[MediaFormat]", S.formats]; share *= .5 }
            else if (!manga) args.format_not = ["MediaFormat", "MUSIC"]
            if (S.need.length) { args.genre_in = ["[String]", S.need]; share *= .3 }
            if (S.ban.length) args.genre_not_in = ["[String]", S.ban]
            if (S.mode === "almost") { /* already only looks at what is airing */ }
            else if (S.finishedOnly) args.status = ["MediaStatus", "FINISHED"]
            else if (!S.unreleased) args.status_not = ["MediaStatus", "NOT_YET_RELEASED"]
            if (!S.adult) args.isAdult = ["Boolean", false]
            return { args: args, pages: Math.max(1, Math.ceil(80 * share)) }
        }
        // Looks through AniList at random pages, and remembers what each set of filters has found.
        // done(error, state): "end" means there is nothing left to find.
        const searches = {}
        const SORTS = ["ID", "POPULARITY_DESC", "FAVOURITES_DESC"]
        function search(S, want, done) {
            const key = Rules.searchKey(S)
            if (!searches[key]) {
                const plan = searchArgs(S)
                searches[key] = { items: [], ids: {}, seen: {}, args: plan.args, reach: plan.pages, top: 100, end: false, waiting: null, sort: S.mode === "surprise" ? "POPULARITY_DESC" : SORTS[Math.floor(Math.random() * SORTS.length)] } // by id, a page is all from the same years
            }
            const st = searches[key]
            if (st.end) return done(null, st)
            if (st.waiting) { st.waiting.push(done); return } // already looking
            st.waiting = [done]
            const finish = (e) => {
                const all = st.waiting
                st.waiting = null
                all.forEach((f) => f(e, st))
            }
            const wide = Object.assign({}, S, { from: "all", skipMine: false })
            const goal = st.items.length + want
            let tries = 0
            function step() {
                if (st.items.length >= goal || tries >= 6) return finish(null)
                const left = []
                for (;;) {
                    for (let p = 1; p <= Math.min(st.reach, st.top); p++) if (!st.seen[p]) left.push(p)
                    if (left.length || st.reach >= st.top) break
                    st.reach *= 2 // everything within reach has been seen, so look further
                }
                if (!left.length) { st.end = true; return finish(null) }
                const page = left[Math.floor(Math.random() * left.length)]
                tries++
                askPage(Object.assign({ sort: ["[MediaSort]", [st.sort]] }, st.args), page, FIELDS, (e, media, more) => {
                    if (e) return finish(st.items.length >= goal - want + 1 ? null : e)
                    st.seen[page] = true
                    if (!media.length) { st.top = Math.min(st.top, page - 1); st.reach = Math.max(1, Math.floor(page / 3)) }
                    else if (!more) st.top = Math.min(st.top, page)
                    media.forEach((m) => {
                        const item = toItem({ media: m, status: "", progress: 0, createdAt: null }, S.type)
                        if (st.ids[item.id]) return
                        st.ids[item.id] = true
                        known[S.type + item.id] = item
                        if (Rules.matching([item], wide).length) st.items.push(item)
                    })
                    ctx.setTimeout(step, 50) // lets other messages through in between
                })
            }
            step()
        }
        // Titles by id. done(items, failed) can give some of them and still say it failed.
        function lookUp(type, ids, onlyFans, done) {
            const items = []
            const todo = ids.slice(0, 500)
            function step() {
                if (!todo.length) return done(items, false)
                const some = todo.splice(0, 50)
                askPage({ type: ["MediaType", type], id_in: ["[Int]", some] }, 1, onlyFans ? "id popularity" : FIELDS, (e, media) => {
                    if (e) return done(items, true)
                    if (onlyFans) some.forEach((id) => { fansOf[id] = 1e9 }) // anything that isn't found can't be a gem
                    media.forEach((m) => {
                        if (onlyFans) { fansOf[num(m.id)] = num(m.popularity) || 0; return }
                        const item = toItem({ media: m, status: "", progress: 0, createdAt: null }, type)
                        known[type + item.id] = item
                        items.push(item)
                    })
                    if (onlyFans) some.forEach((id) => items.push({ id: id, fans: fansOf[id] }))
                    ctx.setTimeout(step, 50)
                })
            }
            step()
        }
        // Your own copy of a title, with its progress, is used over the one from a search.
        function withMine(items, mine) {
            const own = {}
            mine.forEach((m) => { own[m.id] = m })
            return items.map((m) => own[m.id] || m)
        }
        const ids = (msg) => { try { return JSON.parse(str(msg.ids)).map(Number).filter((n) => n > 0) } catch (e) { return [] } }
        view.channel.on("search", (msg) => {
            const type = mediaType(msg.type)
            const have = num(msg.have) || 0
            let S = null
            try { S = Rules.restore(JSON.parse(str(msg.data))) } catch (e) { S = Rules.defaults() }
            S.type = type
            search(S, S.mode === "surprise" ? 90 : 50, (e, st) => send("found", { type: type, key: str(msg.key), items: st.items.slice(have), end: st.end, error: e ? problem(e) : "" }))
        })
        view.channel.on("lookup", (msg) => {
            const type = mediaType(msg.type)
            const what = str(msg.what)
            lookUp(type, ids(msg), what === "fans", (items, failed) => send("looked", { type: type, what: what, key: str(msg.key), items: items, failed: failed }))
        })

        view.channel.on("ready", () => {
            send("init", { settings: load("settings", null), history: load("history", []), removed: load("removed", []), past: load("past", []), presets: load("presets", []), wheels: load("wheels", {}) })
        })

        view.channel.on("load", (msg) => sendList(mediaType(msg.type), str(msg.fresh) === "true"))

        let settingsStamp = 0
        view.channel.on("settings", (msg) => {
            const stamp = num(msg.stamp) || 0
            if (stamp < settingsStamp) return // an older message that arrived late
            settingsStamp = stamp
            try {
                save("settings", JSON.parse(str(msg.data)))
            } catch (e) {
                console.error("Could not read settings", e)
            }
        })

        // The titles landed on, oldest first. A multi-spin sends its whole run each time, so a late
        // message can be skipped without losing anything.
        let pickedStamp = 0
        view.channel.on("picked", (msg) => {
            const stamp = num(msg.stamp) || 0
            if (stamp < pickedStamp) return
            pickedStamp = stamp
            try {
                JSON.parse(str(msg.data)).forEach((p) => remember({ id: num(p.id), type: mediaType(p.type), title: str(p.title), cover: str(p.cover) }))
            } catch (e) {
                console.error("Could not read the picks", e)
            }
        })

        view.channel.on("clearPicks", (msg) => {
            clearPicks(mediaType(msg.type))
            sendLists(true)
        })
        view.channel.on("removePick", (msg) => removePick(num(msg.id), mediaType(msg.type)))
        function removePick(id, type) {
            const keep = (h) => !(h.id === id && h.type === type)
            save("history", load("history", []).filter(keep))
            save("removed", load("removed", []).filter(keep).concat({ id: id, type: type }))
            sendLists(false)
        }
        // Brings a past list back. The current one takes its place among the past lists.
        view.channel.on("swapList", (msg) => {
            const id = str(msg.id)
            const chosen = load("past", []).filter((p) => p.id === id)[0]
            if (!chosen) return
            save("past", load("past", []).filter((p) => p.id !== id))
            clearPicks(chosen.type)
            save("history", chosen.picks.concat(load("history", [])))
            save("removed", (chosen.removed || []).concat(load("removed", [])))
            sendLists(true)
        })
        view.channel.on("deleteList", (msg) => {
            save("past", load("past", []).filter((p) => p.id !== str(msg.id)))
            sendLists(false)
        })

        let presetStamp = 0
        view.channel.on("presets", (msg) => {
            const stamp = num(msg.stamp) || 0
            if (stamp < presetStamp) return
            presetStamp = stamp
            try {
                save("presets", JSON.parse(str(msg.data)))
            } catch (e) {
                console.error("Could not read the presets", e)
            }
        })

        // The titles still on the wheel, so it's the same wheel after leaving the page.
        let wheelStamp = 0
        view.channel.on("wheel", (msg) => {
            const stamp = num(msg.stamp) || 0
            if (stamp < wheelStamp) return
            wheelStamp = stamp
            try {
                const wheels = load("wheels", {})
                wheels[mediaType(msg.type)] = JSON.parse(str(msg.data))
                save("wheels", wheels)
            } catch (e) {
                console.error("Could not read the wheel", e)
            }
        })

        view.channel.on("open", (msg) => {
            const path = mediaType(msg.type) === "MANGA" ? "/manga/entry" : "/entry"
            ctx.screen.navigateTo(path, { id: str(msg.id) })
        })

        // ---- Sequel check ----
        // Follows "prequel" links back from a title to the earliest one that isn't finished yet.
        // done(first, failed): "first" is null when there's nothing to watch before it.
        const SIDE_STORIES = ["OVA", "SPECIAL", "MUSIC", "ONE_SHOT"] // followed, but never suggested
        function findFirst(id, type, items, released, done) {
            const mine = (x) => items.filter((m) => m.id === x)[0]
            const seen = {}
            let first = null
            function step(at, date, steps) {
                seen[at] = true
                let next = null
                try {
                    const details = type === "MANGA" ? $anilist.getMangaDetails(at) : $anilist.getAnimeDetails(at)
                    const edges = (details && details.relations && details.relations.edges) || []
                    for (let i = 0; i < edges.length; i++) {
                        const node = edges[i] && edges[i].node
                        if (!node || str(edges[i].relationType) !== "PREQUEL" || seen[num(node.id)]) continue
                        const found = { id: num(node.id), title: titleOf(node.title || {}), date: dateOf(node.startDate), side: SIDE_STORIES.includes(str(node.format)) }
                        // A prequel that came out later isn't needed first, and one without a date may not be out.
                        if (!found.date || (date && found.date > date)) continue
                        if (!next || (next.side && !found.side) || (next.side === found.side && found.date > next.date)) next = found
                    }
                } catch (e) {
                    console.error("Could not look for earlier seasons", e)
                    return done(first, true)
                }
                const entry = next && mine(next.id)
                const list = entry ? entry.list : ""
                if (!next || list === "COMPLETED" || list === "REPEATING") return done(first, false)
                if (!next.side) first = { id: next.id, title: next.title, started: list === "CURRENT" || !!(entry && entry.progress) }
                if (steps >= 8) return done(first, false)
                ctx.setTimeout(() => step(next.id, next.date, steps + 1), 50) // lets other messages through in between
            }
            const start = mine(id)
            step(id, start ? start.date : released || null, 1)
        }
        view.channel.on("sequel", (msg) => {
            const id = num(msg.id)
            const type = mediaType(msg.type)
            findFirst(id, type, myItems(type) || [], num(msg.date), (first, failed) => send("sequel", { id: id, type: type, first: first, failed: failed }))
        })

        // ---- Picking without the wheel ----
        // "stay" adds the pick to the list without opening its page.
        let lastPick = 0
        function openRandom(type, stay) {
            const now = Date.now()
            if (now - lastPick < (stay ? 350 : 1000)) return // ignore double clicks
            lastPick = now
            const manga = type === "MANGA"
            // Same filters as the Headspin page.
            const settings = Rules.restore(load("settings", null))
            Rules.setType(settings, type)
            const mine = myItems(type)
            if (!mine && settings.from !== "all") {
                ctx.toast.error("Log in to AniList in Seanime first, or pick from Everything.")
                return
            }
            gather(settings, mine || [], (e, items) => {
                if (e) { ctx.toast.error(problem(e)); return }
                let pool = Rules.pool(items, settings, used())
                if (settings.mode === "surprise") pool = Rules.mix(pool, 20, Math.random)
                if (!pool.length && Rules.matching(items, settings).length) {
                    ctx.toast.info("You've landed on everything that matches. Clear your picks to start over.")
                    return
                }
                if (!pool.length) {
                    ctx.toast.warning("No " + (manga ? "manga" : "anime") + " matches your options. Try loosening a filter.")
                    return
                }
                const m = Rules.draw(pool, 1, settings, Math.random)[0]
                remember({ id: m.id, type: type, title: m.title, cover: m.cover })
                if (stay) {
                    sendLists(false) // the wheel page may be open
                    loadPicks()
                    tray.update()
                    return
                }
                ctx.screen.navigateTo(manga ? "/manga/entry" : "/entry", { id: String(m.id) })
                ctx.toast.info("Picked " + m.title)
                if (Rules.mayNeedPrequel(m)) {
                    findFirst(m.id, type, mine || [], m.date, (first) => {
                        if (first) ctx.toast.warning(m.title + " is a sequel. " + (first.started ? "You haven't finished " : "Start with ") + first.title + ".")
                    })
                }
            })
        }
        // The titles to pick from: your lists, or a search of AniList that has enough left to pick.
        function gather(S, mine, done) {
            if (S.from !== "all") return checkFans(S, mine, (failed) => done(failed ? {} : null, mine))
            let rounds = 0
            const next = (e, st) => {
                if (e) return done(e, [])
                const items = withMine(st.items, mine)
                if (st.end || ++rounds > 3 || Rules.pool(items, S, used()).length >= 15) return done(null, items)
                search(S, 50, next)
            }
            const st = searches[Rules.searchKey(S)]
            if (st && !st.waiting) next(null, st)
            else search(S, 50, next)
        }
        // Fills in how popular titles are, which Hidden gems needs and your lists don't say.
        function checkFans(S, items, done) {
            const need = Rules.needFans(items, S)
            if (!need.length) return done(false)
            lookUp(S.type, need.map((m) => m.id), true, (found, failed) => {
                items.forEach((m) => { if (m.fans === null && fansOf[m.id] !== undefined) m.fans = fansOf[m.id] })
                done(failed)
            })
        }

        // ---- Sidebar button ----
        // The style check matters: changing the style triggers this again, so only change it when needed.
        const sidebarHidden = () => load("sidebarHidden", false) === true
        const watched = ctx.dom.observe("[data-vertical-menu-item-link=\"Headspin\"]", (links) => {
            const hide = sidebarHidden()
            for (let i = 0; i < links.length; i++) {
                const isHidden = /display:\s*none/.test(str(links[i].attributes && links[i].attributes.style))
                if (hide && !isHidden) links[i].setStyle("display", "none")
                if (!hide && isHidden) links[i].removeStyle("display")
            }
        })
        const refreshSidebar = watched[1]

        // ---- Tray menu ----
        const TRAY_MODES = [
            ["any", "Anything"], ["surprise", "Surprise me"], ["hidden", "Hidden gems"], ["high", "Highly rated"], ["low", "Poorly rated"],
            ["quick", "Quick watch"], ["weekend", "Weekend watch"], ["long", "Long journey"],
            ["almost", "Almost finished"], ["new", "Newest"], ["90s", "90s classics"], ["00s", "2000s classics"], ["dusty", "Gathering dust"],
        ].map((m) => ({ value: m[0], label: m[1] }))
        const TRAY_GENRES = Rules.genres
        const TRAY_FORMATS = Rules.formatsFor("ANIME")

        const tray = ctx.newTray({
            tooltipText: "Headspin",
            iconUrl: ICON_URL,
            withContent: true,
            width: "52rem",
        })

        const unfolded = { score: false, year: false, genres: false, advanced: false }
        const LINE = "1px solid rgba(255,255,255,0.12)"
        const text = (t, style) => tray.text({ text: t, style: Object.assign({ wordBreak: "normal", overflowWrap: "anywhere" }, style) })
        const muted = (t, style) => text(t, Object.assign({ color: "#9298a3", fontSize: "13px" }, style))
        const heading = (t) => text(t, { fontSize: "15px", fontWeight: "600", width: "auto" })
        const card = (items) => tray.div({
            items: items,
            style: { border: LINE, borderRadius: "14px", background: "rgba(255,255,255,0.03)", padding: "12px 14px", minWidth: "0" },
        })
        const columns = (n, items) => tray.div({ items: items, style: { display: "grid", gridTemplateColumns: "repeat(" + n + ", minmax(0, 1fr))", gap: "8px" } })
        const row = (left, right) => tray.div({ items: [left, right], style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" } })
        const gapAbove = (items) => tray.div({ items: items, style: { marginTop: "10px" } })
        function pill(label, onClick, on, off) {
            const style = { borderRadius: "99px", width: "100%", height: "32px", padding: "0 4px", fontSize: "13px", border: LINE, background: "rgba(255,255,255,0.06)", color: "#d3d6dc" }
            if (on) Object.assign(style, { border: "1px solid #8f7dff", background: "linear-gradient(90deg, #5b3fd6, #3a2a8c)", color: "#ffffff" })
            if (off) Object.assign(style, { border: "1px solid #f2a0a0", color: "#f2a0a0", textDecoration: "line-through" })
            return tray.button({ label: label, onClick: onClick, style: style })
        }
        // The heading of a section that opens and closes when clicked.
        const foldHead = (name, title) => tray.div({
            items: [heading(title), text(unfolded[name] ? "\u25B4" : "\u25BE", { width: "auto", color: "#9298a3" })],
            onClick: "fold:" + name,
            style: { display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" },
        })
        const isScore = (key) => key.indexOf("score") === 0
        const shown = (key, S) => (S[key] === null ? null : isScore(key) ? Rules.showScore(S[key], S.scoreAs) : String(S[key]))
        const box = (key, S, hint) => tray.input({ placeholder: hint, value: shown(key, S) || "", onChange: "number:" + key, size: "sm" })
        const range = (lo, hi, S, a, b) => tray.div({
            items: [box(lo, S, a), muted("to", { width: "auto" }), box(hi, S, b)],
            style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", gap: "6px", alignItems: "center" },
        })
        const rangeText = (lo, hi, a, b, none) => (lo === null && hi === null ? none : (lo === null ? a : lo) + " \u2013 " + (hi === null ? b : hi))

        // ---- Picks shown in the tray ----
        const TRAY_PICKS = 8
        let openPick = -1 // which pick is opened up; the rest stay small
        let picks = null // worked out when the menu opens, so changing an option stays quick
        let animeItems = null // the anime list, for counting what matches
        const firsts = {} // earlier seasons that were looked up, by title
        // Looks for an earlier season of the pick that is opened up.
        function checkFirst() {
            const p = picks && picks[openPick]
            if (!p || !Rules.mayNeedPrequel(p.item)) return
            const key = p.pick.type + p.pick.id
            if (firsts[key] !== undefined) return
            firsts[key] = null
            // A moment later, so the menu never waits for AniList.
            ctx.setTimeout(() => findFirst(p.pick.id, p.pick.type, p.all, p.item.date, (first, failed) => {
                if (failed && !first) { delete firsts[key]; return } // asks again next time
                firsts[key] = first
                if (first) tray.update()
            }), 60)
        }
        function loadPicks() {
            Object.keys(firsts).forEach((k) => { delete firsts[k] }) // something may have been finished since
            const all = load("history", [])
            const history = all.slice(0, TRAY_PICKS).reverse() // newest at the bottom
            const found = {}
            const lists = { ANIME: [], MANGA: [] }
            animeItems = null
            ;["ANIME", "MANGA"].forEach((type) => {
                if (type === "MANGA" && !history.some((h) => h.type === type)) return
                const items = myItems(type)
                if (!items) return
                items.forEach((m) => { found[type + m.id] = m })
                lists[type] = items
                if (type === "ANIME") animeItems = items
            })
            picks = history.map((h, i) => ({ pick: h, item: found[h.type + h.id] || known[h.type + h.id], all: lists[h.type], number: all.length - history.length + i + 1 }))
            openPick = picks.length - 1
            checkFirst()
            // Picks that aren't on your lists need their details from AniList.
            ;["ANIME", "MANGA"].forEach((type) => {
                const missing = picks.filter((p) => !p.item && p.pick.type === type).map((p) => p.pick.id)
                if (missing.length) ctx.setTimeout(() => lookUp(type, missing, false, (items) => {
                    if (!items.length) return
                    picks.forEach((p) => { p.item = p.item || known[p.pick.type + p.pick.id] })
                    tray.update()
                    checkFirst()
                }), 60)
            })
        }
        function pickCard(p, i, as) {
            const m = p.item
            const manga = p.pick.type === "MANGA"
            const first = i === openPick
            const number = (style) => text(String(p.number), Object.assign({ width: "auto", lineHeight: "1", fontWeight: "800" }, style))
            const score = (m, style) => text("\u2605 " + Rules.showScore(m.score, as), Object.assign({ width: "auto", fontWeight: "700", lineHeight: "1.3", color: Rules.scoreColor(m.score) }, style))
            if (!first) {
                const small = [number({ fontSize: "22px", minWidth: "30px", color: "rgba(255,255,255,0.45)" })]
                if (p.pick.cover) small.push(tray.img({ src: p.pick.cover, alt: "", style: { width: "30px", height: "42px", objectFit: "cover", borderRadius: "5px", flex: "none" } }))
                small.push(text(p.pick.title, { flex: "1", minWidth: "0", fontSize: "14px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }))
                if (m && m.score) small.push(score(m, { fontSize: "14px", flex: "none" }))
                return tray.div({
                    items: small, onClick: "select:" + i,
                    style: { display: "flex", alignItems: "center", gap: "10px", padding: "7px 14px", border: LINE, borderRadius: "12px", background: "rgba(255,255,255,0.03)", cursor: "pointer" },
                })
            }
            const style = {
                position: "relative", overflow: "hidden", borderRadius: "14px", padding: "14px", backgroundColor: "#101013",
                border: "1px solid rgba(143,125,255,0.6)",
            }
            if (m && m.banner) Object.assign(style, {
                backgroundImage: "linear-gradient(rgba(16,16,19,0.55), #101013 85%), url(" + JSON.stringify(m.banner) + ")",
                backgroundSize: "cover", backgroundPosition: "center",
            })
            const clamp = (lines) => ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: String(lines), overflow: "hidden" })
            const info = [text(p.pick.title, Object.assign({ fontSize: "16px", fontWeight: "600", lineHeight: "1.25", paddingRight: "36px" }, clamp(2)))]
            if (m) {
                if (m.score) info.push(score(m, { fontSize: "18px", marginTop: "4px" }))
                info.push(muted(Rules.facts(m, manga), { color: "#c3c7cf", marginTop: "4px" }))
                info.push(muted(m.genres.join(", "), Object.assign({ color: "#c3c7cf" }, clamp(1))))
                if (m.synopsis) info.push(muted(m.synopsis, Object.assign({ color: "#c3c7cf", marginTop: "6px" }, clamp(2))))
            }
            const small = { height: "32px", borderRadius: "8px", fontSize: "13px", width: "auto" }
            info.push(tray.div({
                items: [
                    tray.button({ label: m ? Rules.openLabel(m, manga) : "Open", onClick: "pick:" + i, style: Object.assign({ border: "0", background: "#6152df", color: "#ffffff", fontWeight: "600" }, small) }),
                    tray.button({ label: "Remove", onClick: "remove:" + i, style: Object.assign({ border: LINE, background: "transparent", color: "#9298a3" }, small) }),
                ],
                style: { display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" },
            }))
            const parts = [number({ position: "absolute", top: "10px", right: "14px", fontSize: "30px", color: "#b3a8ff" })]
            const inner = [tray.div({ items: info, style: { minWidth: "0", flex: "1" } })]
            if (p.pick.cover) inner.unshift(tray.img({ src: p.pick.cover, alt: "", style: { width: "88px", height: "132px", objectFit: "cover", borderRadius: "8px", flex: "none" } }))
            parts.push(tray.div({ items: inner, style: { display: "flex", gap: "14px", alignItems: "flex-start" } }))
            const before = firsts[p.pick.type + p.pick.id]
            if (before) parts.push(tray.div({
                items: [text("This is a sequel. " + (before.started ? "You haven't finished " : "Start with ") + before.title + ".", { fontSize: "13px", color: "#f3dca6" })],
                onClick: "first:" + i,
                style: { marginTop: "12px", padding: "7px 11px", border: "1px solid rgba(255,198,74,0.35)", borderRadius: "8px", background: "rgba(255,198,74,0.08)", cursor: "pointer" },
            }))
            return tray.div({ items: parts, style: style })
        }
        function pickColumn(as) {
            if (!picks) loadPicks()
            const top = [heading("Your picks")]
            if (picks.length) top.push(tray.button({ label: "Clear", onClick: "clear-picks", intent: "gray-link", size: "xs" }))
            return tray.stack([
                tray.div({ items: top, style: { display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: "40px" } }),
            ].concat(picks.length ? picks.map((p, i) => pickCard(p, i, as)) : [
                tray.div({ items: [muted("Nothing picked yet. Your picks will line up here.")], style: { border: "1px dashed rgba(255,255,255,0.12)", borderRadius: "14px", padding: "28px 16px", textAlign: "center" } }),
            ]), { gap: 2.5, style: { position: "sticky", top: "0" } })
        }

        // The tray shows the anime options, whichever tab the Spin page was left on.
        function traySettings() {
            const S = Rules.restore(load("settings", null))
            Rules.setType(S, "ANIME")
            return S
        }

        const trayPresets = () => load("presets", []).filter((p) => p.type === "ANIME").slice(0, Rules.PRESET_LIMIT)
        // Seanime keeps what a menu or text box shows when the tray is redrawn. After a preset changes
        // them all, a different outer element makes it draw them again.
        let redrawn = 0
        let checkingFans = false
        let fansFailed = false

        tray.render(() => {
            const S = traySettings()
            const saved = trayPresets()
            const now = Rules.filtersOf(S)
            const changedAny = !Rules.sameFilters(now, Rules.filtersOf(Rules.defaults()))
            if (!picks) loadPicks()
            const everything = S.from === "all"
            const checking = !everything && animeItems && Rules.needFans(animeItems, S).length > 0
            if (checking && !checkingFans && !fansFailed) {
                checkingFans = true
                ctx.setTimeout(() => checkFans(S, animeItems, (failed) => {
                    fansFailed = failed
                    checkingFans = false
                    tray.update()
                }), 60)
            }
            const matching = animeItems ? Rules.matching(animeItems, S).length : -1
            const waiting = animeItems ? Rules.pool(animeItems, S, used()).length : -1
            const count = everything ? "Picking from all of AniList."
                : checking ? (fansFailed ? "Couldn't check how popular your titles are." : "Checking your list\u2026")
                : matching < 0 ? "Find your next anime."
                : !matching ? "Nothing matches. Loosen a filter."
                : !waiting ? "You've landed on everything that matches."
                : waiting + (waiting === 1 ? " title" : " titles") + " to pick from"
            const options = tray.stack([
                tray.div({
                    items: [
                        tray.img({ src: ICON_URL, alt: "", width: "40", height: "40", style: { borderRadius: "10px" } }),
                        tray.div([
                            text("Headspin", { fontSize: "20px", fontWeight: "700", lineHeight: "1.2", color: "#b3a8ff" }),
                            muted(count, matching === 0 && !everything && !checking ? { color: "#f2a0a0" } : {}),
                        ], { style: { flex: "1", minWidth: "0" } }),
                    ].concat(changedAny ? [tray.button({ label: "Reset", onClick: "reset-filters", intent: "gray-link", size: "xs" })] : []),
                    style: { display: "flex", alignItems: "center", gap: "12px" },
                }),
                tray.button({
                    label: "Random anime", onClick: "random-anime",
                    style: { width: "100%", height: "46px", borderRadius: "12px", fontSize: "18px", fontWeight: "700", border: "1px solid #8f7dff", background: "linear-gradient(90deg, #7c5cff, #4a22d4)", color: "#ffffff" },
                }),
                columns(3, [pill("Just pick one", "just-pick"), pill("Random manga", "random-manga"), pill(S.style === "cards" ? "Open the cards" : "Open the wheel", "open-wheel")]),
            ].concat(saved.length ? [card([
                heading("Presets"),
                gapAbove([columns(2, saved.map((p, i) => pill(p.name, "preset:" + i, Rules.sameFilters(p.filters, now))))]),
            ])] : [], [
                card([
                    row(heading("Pick from"), everything ? muted("", { width: "auto" }) : tray.button({ label: Rules.allLists(S) ? "Just Planning" : "All lists", onClick: "all-lists", intent: "gray-link", size: "xs" })),
                    gapAbove([columns(2, [pill("My lists", "from:mine", !everything), pill("Everything", "from:all", everything)])]),
                    gapAbove(everything ? [
                        muted("Anything on AniList that fits your options."),
                        tray.div({ items: [tray.switch({ label: "Leave out titles on my lists", value: S.skipMine, onChange: "skip-mine" })], style: { marginTop: "8px" } }),
                    ] : [columns(3, Rules.lists.map((l) => pill((S.lists.includes(l[0]) ? "\u2713 " : "") + l[1], "list:" + l[0], S.lists.includes(l[0]))))]),
                ]),
                columns(2, [
                    card([heading("Mode"), gapAbove([tray.select({ label: "", options: TRAY_MODES.filter((m) => Rules.modeFits(S, m.value)), value: S.mode, onChange: "set-mode" })])]),
                    card([heading("Season"), gapAbove([tray.select({ label: "", options: Rules.seasons.map((x) => ({ value: x[0], label: x[1] })), value: S.season, onChange: "set-season" })])]),
                ]),
                columns(2, [
                    card([foldHead("score", "Score range"), gapAbove([unfolded.score ? range("scoreMin", "scoreMax", S, "0", String(S.scoreAs)) : muted(rangeText(shown("scoreMin", S), shown("scoreMax", S), 0, S.scoreAs, "0 \u2013 " + S.scoreAs), { fontSize: "16px" })])]),
                    card([foldHead("year", "Year range"), gapAbove([unfolded.year ? range("yearMin", "yearMax", S, "Any", "Any") : muted(rangeText(S.yearMin, S.yearMax, "Any", "now", "Any year"), { fontSize: "16px" })])]),
                ]),
                card([
                    foldHead("genres", "Genres"),
                    muted(Rules.genreSummary(S), { marginTop: "4px", color: "#d3d6dc" }),
                    muted("Click a genre once to require it, twice to exclude it."),
                ].concat(unfolded.genres ? [
                    gapAbove([columns(3, TRAY_GENRES.map((g) => pill(g, "genre:" + g, S.need.includes(g), S.ban.includes(g))))]),
                ] : [])),
                card([foldHead("advanced", "Advanced")].concat(unfolded.advanced ? [
                    gapAbove([
                        muted("Format", { marginBottom: "6px" }),
                        columns(4, TRAY_FORMATS.map((f) => pill(Rules.formats[f], "format:" + f, S.formats.includes(f)))),
                        muted("Episodes", { margin: "12px 0 6px" }),
                        range("lenMin", "lenMax", S, "Any", "Any"),
                        muted("Favor higher rated", { margin: "12px 0 6px" }),
                        columns(3, Rules.favors.map((f) => pill(f[1], "favor:" + f[0], S.favor === f[0]))),
                        muted("Show scores out of", { margin: "12px 0 6px" }),
                        columns(3, Rules.scales.map((n) => pill(String(n), "scale:" + n, S.scoreAs === n))),
                        tray.div({
                            items: Rules.checks.map((c) => tray.switch({ label: c[1], value: S[c[0]], onChange: "check:" + c[0] }))
                                .concat(tray.switch({ label: "Show Headspin in the sidebar", value: !sidebarHidden(), onChange: "set-sidebar" })),
                            style: { display: "grid", gap: "10px", marginTop: "14px" },
                        }),
                    ]),
                ] : [])),
            ]), { gap: 2.5 })
            // Side by side, or stacked when the window is narrow.
            const style = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 21rem), 1fr))", gap: "16px", alignItems: "start" }
            const both = [options, pickColumn(S.scoreAs)]
            return redrawn % 2 ? tray.flex({ items: both, style: style, gap: 4 }) : tray.div({ items: both, style: style })
        })
        tray.onOpen(() => {
            fansFailed = false
            loadPicks()
            tray.update()
        })

        // Every option in the tray goes through here: change, save, tell the Spin page, redraw.
        function change(edit) {
            const S = traySettings()
            edit(S)
            save("settings", S)
            send("tray", S)
            tray.update()
        }
        for (let i = 0; i < Rules.PRESET_LIMIT; i++) ctx.registerEventHandler("preset:" + i, () => {
            const p = trayPresets()[i]
            if (!p) return
            redrawn++
            change((S) => Rules.useFilters(S, p.filters))
        })
        Rules.lists.forEach((l) => ctx.registerEventHandler("list:" + l[0], () => change((S) => { S.lists = Rules.toggle(S.lists, l[0]) })))
        ctx.registerEventHandler("all-lists", () => change(Rules.toggleAll))
        ;["mine", "all"].forEach((from) => ctx.registerEventHandler("from:" + from, () => {
            redrawn++ // the modes on offer change
            change((S) => Rules.setFrom(S, from))
        }))
        ctx.registerEventHandler("skip-mine", (e) => change((S) => { S.skipMine = str(e.value) === "true" }))
        TRAY_GENRES.forEach((g) => ctx.registerEventHandler("genre:" + g, () => change((S) => Rules.cycleGenre(S, g))))
        TRAY_FORMATS.forEach((f) => ctx.registerEventHandler("format:" + f, () => change((S) => { S.formats = Rules.toggle(S.formats, f) })))
        Rules.favors.forEach((f) => ctx.registerEventHandler("favor:" + f[0], () => change((S) => { S.favor = f[0] })))
        Rules.scales.forEach((n) => ctx.registerEventHandler("scale:" + n, () => {
            redrawn++ // so the score boxes show the new numbers
            change((S) => { S.scoreAs = n })
        }))
        ctx.registerEventHandler("reset-filters", () => {
            redrawn++
            change((S) => Rules.useFilters(S, Rules.defaults()))
        })
        Rules.checks.forEach((c) => ctx.registerEventHandler("check:" + c[0], (e) => change((S) => { S[c[0]] = str(e.value) === "true" })))
        ;["scoreMin", "scoreMax", "yearMin", "yearMax", "lenMin", "lenMax"].forEach((k) => ctx.registerEventHandler("number:" + k, (e) => change((S) => {
            const v = str(e.value).trim()
            S[k] = v === "" || isNaN(Number(v)) ? null : isScore(k) ? Rules.readScore(Number(v), S.scoreAs) : Number(v)
        })))
        Object.keys(unfolded).forEach((k) => ctx.registerEventHandler("fold:" + k, () => {
            unfolded[k] = !unfolded[k]
            tray.update()
        }))

        for (let i = 0; i < TRAY_PICKS; i++) ctx.registerEventHandler("pick:" + i, () => {
            const p = picks && picks[i]
            if (!p) return
            tray.close()
            ctx.screen.navigateTo(p.pick.type === "MANGA" ? "/manga/entry" : "/entry", { id: String(p.pick.id) })
        })
        for (let i = 0; i < TRAY_PICKS; i++) ctx.registerEventHandler("select:" + i, () => {
            openPick = i
            tray.update()
            checkFirst()
        })
        for (let i = 0; i < TRAY_PICKS; i++) ctx.registerEventHandler("remove:" + i, () => {
            const p = picks && picks[i]
            if (!p) return
            removePick(p.pick.id, p.pick.type)
            loadPicks()
            tray.update()
        })
        for (let i = 0; i < TRAY_PICKS; i++) ctx.registerEventHandler("first:" + i, () => {
            const p = picks && picks[i]
            const before = p && firsts[p.pick.type + p.pick.id]
            if (!before) return
            tray.close()
            ctx.screen.navigateTo(p.pick.type === "MANGA" ? "/manga/entry" : "/entry", { id: String(before.id) })
        })
        ctx.registerEventHandler("clear-picks", () => {
            clearPicks("ANIME")
            clearPicks("MANGA")
            sendLists(true) // the wheel page may be open
            picks = []
            tray.update()
        })
        ctx.registerEventHandler("random-anime", () => { tray.close(); openRandom("ANIME") })
        ctx.registerEventHandler("just-pick", () => openRandom("ANIME", true))
        ctx.registerEventHandler("random-manga", () => { tray.close(); openRandom("MANGA") })
        ctx.registerEventHandler("open-wheel", () => {
            tray.close()
            ctx.screen.navigateTo("/webview", { id: "spin-wheel" })
        })
        ctx.registerEventHandler("set-mode", (e) => change((S) => Rules.setMode(S, str(e.value))))
        ctx.registerEventHandler("set-season", (e) => change((S) => Rules.setSeason(S, str(e.value))))
        ctx.registerEventHandler("set-sidebar", (e) => {
            save("sidebarHidden", str(e.value) !== "true")
            refreshSidebar()
        })
    })
}
