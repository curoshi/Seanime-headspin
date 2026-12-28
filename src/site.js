// Runs Headspin as a website. The plugin's code runs unchanged; this file gives it the few things
// it normally gets from Seanime, using AniList's public API and this browser's storage.
(function () {
    "use strict"
    // "guest" has no lists. "mal" uses a file from MyAnimeList. The page reads these.
    const site = window.HEADSPIN_SITE = { guest: false, mal: false }
    const API = "https://graphql.anilist.co"
    const memory = {} // used when the browser blocks storage
    const store = {
        get: (k) => { try { return localStorage.getItem("headspin:" + k) } catch (e) { return memory[k] === undefined ? null : memory[k] } },
        set: (k, v) => { memory[k] = v; try { localStorage.setItem("headspin:" + k, v) } catch (e) { /* private window or full */ } },
        remove: (k) => { delete memory[k]; try { localStorage.removeItem("headspin:" + k) } catch (e) { /* same */ } },
    }
    // An AniList name, or one of these two. Names on AniList can't have an "@".
    const GUEST = "@guest", MAL = "@mal"
    let user = store.get("user") || ""

    // Lists from MyAnimeList can be too big for normal storage, so they go in the browser's database.
    const saved = {}
    const database = (mode, work) => new Promise((done, fail) => {
        const open = indexedDB.open("headspin", 1)
        open.onupgradeneeded = () => open.result.createObjectStore("lists")
        open.onerror = () => fail(open.error)
        open.onsuccess = () => {
            const task = open.result.transaction("lists", mode), req = work(task.objectStore("lists"))
            task.oncomplete = () => { open.result.close(); done(req && req.result) }
            task.onerror = task.onabort = () => { open.result.close(); fail(task.error) }
        }
    })
    const keep = async (k, v) => { saved[k] = v; try { await database("readwrite", (s) => s.put(v, k)) } catch (e) { return false } return true }
    const recall = async (k) => { if (saved[k]) return saved[k]; try { return await database("readonly", (s) => s.get(k)) } catch (e) { return undefined } }

    // ---- AniList ----
    async function ask(query, variables) {
        let res
        try {
            res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: query, variables: variables }) })
        } catch (e) {
            throw new Error("Couldn't reach AniList. Check your connection and try again.")
        }
        const body = await res.json().catch(() => null)
        if (res.ok && body && body.data && !body.errors) return body.data
        const why = String((body && body.errors && body.errors[0] && body.errors[0].message) || "")
        if (res.status === 429) throw Object.assign(new Error("AniList is getting too many requests. Try again in a minute."), { busy: true })
        if (/private/i.test(why)) throw new Error("That AniList profile is private, so its lists can't be read.")
        if (res.status === 404) throw new Error("There's no AniList user with that name.")
        throw new Error("AniList had a problem. Try again in a moment.")
    }
    const LIST = `query ($name: String, $type: MediaType) { MediaListCollection(userName: $name, type: $type) { lists { entries {
        status progress createdAt media { id idMal title { userPreferred english romaji native } coverImage { extraLarge large medium color } bannerImage
        format status(version: 2) season seasonYear startDate { year month day } meanScore episodes chapters duration genres isAdult popularity description nextAiringEpisode { episode } } } } } }`
    const RELATIONS = `query ($id: Int) { Media(id: $id) { id relations { edges { relationType(version: 2) node { id idMal format title { userPreferred english romaji native } startDate { year month day } } } } } }`
    const lists = {}
    const relations = {}
    const malIds = {} // AniList id to MyAnimeList id, for opening pages there
    const noteIds = (media) => media.forEach((m) => { if (m && m.idMal) malIds[m.id] = m.idMal })
    const EMPTY = { MediaListCollection: { lists: [] } }
    const fetchList = async (name, type) => { lists[type] = await ask(LIST, { name: name, type: type }) }

    // ---- What the plugin gets from Seanime ----
    const handlers = {}
    const listeners = {}
    let wanted = null // the title whose earlier seasons were asked for but aren't here yet
    const details = (id) => {
        if (relations[id]) return relations[id]
        wanted = id
        throw new Error("not loaded yet")
    }
    const none = () => () => {}
    const toPage = (name, data) => { (listeners[name] || []).forEach((f) => f(data)) }
    const quiet = { log: () => {}, warn: () => {}, error: (...a) => { if (wanted === null) console.error(...a) } }
    const $ui = { register: (start) => start({
        setTimeout: (f, ms) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
        newWebview: () => ({ setContent: () => {}, channel: {
            on: (name, f) => { handlers[name] = f },
            send: (name, data) => {
                // A lookup that's missing something isn't finished: get it, then ask again.
                if (name === "sequel" && wanted !== null) return
                setTimeout(() => toPage(name, data), 0)
            },
        } }),
        newTray: () => ({ render: () => {}, onOpen: () => {}, update: () => {}, close: () => {} }),
        registerEventHandler: () => {},
        dom: { observe: none },
        toast: { info: () => {}, warning: () => {}, error: () => {} },
        screen: { navigateTo: (path, q) => {
            const type = path.indexOf("manga") >= 0 ? "manga/" : "anime/"
            window.open(site.mal && malIds[q.id] ? "https://myanimelist.net/" + type + malIds[q.id] : "https://anilist.co/" + type + q.id, "_blank", "noopener")
        } },
    }) }
    const $storage = { get: (k) => store.get(user.toLowerCase() + ":" + k), set: (k, v) => store.set(user.toLowerCase() + ":" + k, v) }
    const $anilist = { getRawAnimeCollection: () => lists.ANIME, getRawMangaCollection: () => lists.MANGA, getAnimeDetails: details, getMangaDetails: details, askLater: askLater }
    function askLater(query, variables, done) {
        ask(query, variables).then((data) => { if (data.Page) noteIds(data.Page.media || []); done(null, data) }, (e) => { e.shown = true; done(e, null) })
    }

    async function load(msg) {
        const type = msg.type === "MANGA" ? "MANGA" : "ANIME"
        try {
            if (user === GUEST) lists[type] = EMPTY
            else if (user === MAL) lists[type] = lists[type] || (await recall(type)) || EMPTY
            else if (!lists[type] || String(msg.fresh) === "true") await fetchList(user, type)
            lists[type].MediaListCollection.lists.forEach((l) => noteIds(l.entries.map((x) => x.media)))
            handlers.load({ type: type, fresh: false })
        } catch (e) {
            toPage("list", JSON.stringify({ type: type, error: e.message }))
        }
    }
    // One lookup at a time, since each asks AniList for one title after another.
    let line = Promise.resolve()
    const sequel = (msg) => { line = line.then(async () => {
        for (let i = 0; i < 9; i++) {
            wanted = null
            handlers.sequel(msg)
            // The plugin takes a short break between seasons, so give it time to need something.
            for (let k = 0; k < 12 && wanted === null; k++) await new Promise((done) => setTimeout(done, 50))
            if (wanted === null) return
            const id = wanted
            try {
                relations[id] = (await ask(RELATIONS, { id: id })).Media
                noteIds(relations[id].relations.edges.map((x) => x.node))
            } catch (e) {
                wanted = null
                toPage("sequel", JSON.stringify({ id: msg.id, type: msg.type, first: null, failed: true }))
                return
            }
        }
        wanted = null
    }) }

    window.webview = {
        on: (name, f) => { (listeners[name] = listeners[name] || []).push(f) },
        send: (name, data) => {
            if (!user || !handlers.ready) return // still on the start screen; the page asks again
            if (name === "load") return load(data)
            if (name === "sequel") return sequel(data)
            if (handlers[name]) handlers[name](data)
        },
    }

    // ---- The plugin ----
    function run() {
        const console = quiet
        __PLUGIN__
        init()
    }

    // ---- MyAnimeList ----
    // MyAnimeList doesn't let websites read lists, but it does let you download yours. That file only
    // has names and progress, so everything else is looked up on AniList.
    const STATUS = { watching: "CURRENT", reading: "CURRENT", completed: "COMPLETED", "on-hold": "PAUSED", dropped: "DROPPED", "plan to watch": "PLANNING", "plan to read": "PLANNING",
        1: "CURRENT", 2: "COMPLETED", 3: "PAUSED", 4: "DROPPED", 6: "PLANNING" }
    async function readMal(file) {
        const bad = new Error("That isn't a list from MyAnimeList. Look for a file like animelist_123.xml.gz.")
        let blob = file
        const head = new Uint8Array(await file.slice(0, 2).arrayBuffer())
        if (head[0] === 0x1f && head[1] === 0x8b) {
            if (!window.DecompressionStream) throw new Error("This browser can't open .gz files. Unzip it first, then pick the .xml file.")
            try { blob = await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).blob() } catch (e) { throw bad }
        }
        const doc = new DOMParser().parseFromString(await blob.text(), "text/xml")
        if (doc.querySelector("parsererror") || !doc.querySelector("myanimelist")) throw bad
        const type = doc.querySelector("myanimelist > manga") ? "MANGA" : "ANIME"
        const text = (node, tag) => { const x = node.getElementsByTagName(tag)[0]; return x ? x.textContent.trim() : "" }
        const seen = {}
        const entries = [...doc.querySelectorAll(type === "MANGA" ? "myanimelist > manga" : "myanimelist > anime")].map((x) => ({
            id: Number(text(x, type === "MANGA" ? "manga_mangadb_id" : "series_animedb_id")) || Number(text(x, "series_mangadb_id")),
            status: STATUS[text(x, "my_status").toLowerCase()] || "PLANNING",
            progress: Number(text(x, type === "MANGA" ? "my_read_chapters" : "my_watched_episodes")) || 0,
        })).filter((x) => x.id > 0 && !seen[x.id] && (seen[x.id] = true))
        return { type: type, name: text(doc, "user_name"), entries: entries }
    }
    const wait = (ms) => new Promise((done) => setTimeout(done, ms))
    const BY_MAL = `query ($ids: [Int], $type: MediaType) { Page(page: 1, perPage: 50) { media(idMal_in: $ids, type: $type) {
        id idMal title { userPreferred english romaji native } coverImage { extraLarge large medium color } bannerImage format status(version: 2) season seasonYear
        startDate { year month day } meanScore popularity episodes chapters duration genres isAdult description nextAiringEpisode { episode } } } }`
    async function fillMal(list, tell) {
        const found = {}
        for (let at = 0; at < list.entries.length; at += 50) {
            tell("Looking up your titles\u2026 " + Math.min(at + 50, list.entries.length) + " of " + list.entries.length)
            const ids = list.entries.slice(at, at + 50).map((x) => x.id)
            for (let tries = 0; ; tries++) {
                try {
                    ;(await ask(BY_MAL, { ids: ids, type: list.type })).Page.media.forEach((m) => { found[m.idMal] = found[m.idMal] || m })
                    break
                } catch (e) {
                    if (tries >= 3) throw e
                    if (e.busy) tell("AniList asked for a short break. Carrying on in a minute\u2026")
                    await wait(e.busy ? site.breakMs || 61000 : 1500)
                }
            }
            if (at > 1000) await wait(1500) // big lists go slower, to stay under AniList's limit
        }
        const entries = list.entries.filter((x) => found[x.id]).map((x) => {
            const m = found[x.id]
            return { status: x.status, progress: x.progress, createdAt: null, media: Object.assign({}, m, { description: String(m.description || "").slice(0, 1500) }) }
        })
        return { data: { MediaListCollection: { lists: [{ entries: entries }] } }, missing: list.entries.length - entries.length }
    }

    // ---- Start screen and header ----
    const LOGO = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="#e5e7eb" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/></svg>`
    document.addEventListener("DOMContentLoaded", () => {
        const get = (id) => document.getElementById(id)
        const app = get("app")
        const top = document.createElement("div")
        top.id = "site"
        top.innerHTML = LOGO(26) + '<b>Headspin</b><span class="muted" id="who"></span><button class="link" id="change">Change</button>'
        const start = document.createElement("div")
        start.id = "start"
        start.innerHTML = LOGO(64) + `<h1>What are you watching next?</h1><div class="muted">Spin a wheel or flip a card to find out.</div>
            <div class="seg" id="ways" role="group" aria-label="Where your list is"><button data-way="anilist">AniList</button><button data-way="mal">MyAnimeList</button><button data-way="guest">No account</button></div>
            <div data-for="anilist">
                <form><input id="user" aria-label="AniList username" placeholder="AniList username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="60" required><button class="btn main" id="go">Go</button></form>
                <div class="muted">No login needed. Your list has to be public.</div>
            </div>
            <div data-for="mal">
                <ol class="muted"><li>Open <a href="https://myanimelist.net/panel.php?go=export" target="_blank" rel="noopener">MyAnimeList's export page</a> and download your anime list, your manga list, or both.</li><li>Pick what you downloaded here. No need to unzip it.</li></ol>
                <input type="file" id="files" accept=".xml,.gz,application/gzip,application/x-gzip,text/xml" multiple hidden>
                <button class="btn main wide" id="pickFiles">Pick your list</button>
                <button class="btn wide" id="keepMal" hidden>Use the list from last time</button>
                <div class="muted">It stays in this browser. Add it again when it changes.</div>
            </div>
            <div data-for="guest">
                <button class="btn main wide" id="goGuest">Start picking</button>
                <div class="muted">Picks from everything on AniList, by mode, genre, year and score.</div>
            </div>
            <div id="problem" role="alert"></div><div id="progress" class="muted" role="status"></div>`
        app.before(top, start)
        const say = (text) => { get("problem").textContent = text; get("progress").textContent = "" }
        const tell = (text) => { get("problem").textContent = ""; get("progress").textContent = text }
        function way(w) {
            start.querySelectorAll("[data-way]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.way === w)))
            start.querySelectorAll("[data-for]").forEach((d) => { d.hidden = d.dataset.for !== w })
            say("")
            store.set("way", w)
        }
        let busy = false
        start.querySelectorAll("[data-way]").forEach((b) => { b.onclick = () => { if (!busy) way(b.dataset.way) } })
        function enter(name) {
            user = name
            store.set("user", name)
            show()
        }
        const show = () => {
            app.hidden = top.hidden = !user
            start.hidden = !!user
            if (!user) {
                get("user").value = store.get("last") || ""
                way(["mal", "guest"].includes(store.get("way")) ? store.get("way") : "anilist")
                Promise.all([recall("ANIME"), recall("MANGA")]).then((x) => { get("keepMal").hidden = !x[0] && !x[1] })
                return
            }
            site.guest = user === GUEST
            site.mal = user === MAL
            get("who").textContent = site.guest ? "" : site.mal ? store.get("malName") || "MyAnimeList" : user
            get("change").textContent = site.guest ? "Add your list" : "Change"
            run()
        }
        start.querySelector("form").onsubmit = async (e) => {
            e.preventDefault()
            const name = get("user").value.trim().replace(/^https?:\/\/anilist\.co\/user\/([^/]+).*$/i, "$1").replace(/@/g, "")
            const go = get("go")
            if (!name || busy) return
            busy = go.disabled = true
            go.textContent = "Loading\u2026"
            say("")
            try {
                await fetchList(name, "ANIME")
                store.set("last", name)
                enter(name)
            } catch (err) {
                say(err.message)
            }
            busy = go.disabled = false
            go.textContent = "Go"
        }
        get("goGuest").onclick = () => enter(GUEST)
        get("keepMal").onclick = () => { if (!busy) enter(MAL) }
        get("pickFiles").onclick = () => { if (!busy) get("files").click() }
        get("files").onchange = async () => {
            const files = [...get("files").files]
            get("files").value = "" // so the same file can be picked again
            if (!files.length || busy) return
            busy = get("pickFiles").disabled = true
            tell("Reading your list\u2026")
            try {
                let any = 0
                for (const file of files) {
                    const list = await readMal(file)
                    const full = await fillMal(list, tell)
                    any += list.entries.length - full.missing
                    await keep(list.type, full.data)
                    if (list.name) store.set("malName", list.name)
                }
                if (!any) throw new Error("There's nothing on that list yet.")
                enter(MAL)
            } catch (err) {
                say(err.message)
            }
            busy = get("pickFiles").disabled = false
        }
        get("change").onclick = () => { store.remove("user"); location.reload() }
        show()
    })
})()
