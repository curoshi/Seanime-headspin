// Runs Headspin as a website. The plugin's code runs unchanged; this file gives it the few things
// it normally gets from Seanime, using AniList's public API and this browser's storage.
(function () {
    "use strict"
    window.HEADSPIN_SITE = true
    const API = "https://graphql.anilist.co"
    const memory = {} // used when the browser blocks storage
    const store = {
        get: (k) => { try { return localStorage.getItem("headspin:" + k) } catch (e) { return memory[k] === undefined ? null : memory[k] } },
        set: (k, v) => { memory[k] = v; try { localStorage.setItem("headspin:" + k, v) } catch (e) { /* private window or full */ } },
        remove: (k) => { delete memory[k]; try { localStorage.removeItem("headspin:" + k) } catch (e) { /* same */ } },
    }
    let user = store.get("user") || ""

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
        if (res.status === 429) throw new Error("AniList is getting too many requests. Try again in a minute.")
        if (/private/i.test(why)) throw new Error("That AniList profile is private, so its lists can't be read.")
        if (res.status === 404) throw new Error("There's no AniList user with that name.")
        throw new Error("AniList had a problem. Try again in a moment.")
    }
    const LIST = `query ($name: String, $type: MediaType) { MediaListCollection(userName: $name, type: $type) { lists { entries {
        status progress createdAt media { id title { userPreferred english romaji native } coverImage { extraLarge large medium color } bannerImage
        format status(version: 2) season seasonYear startDate { year month day } meanScore episodes chapters duration genres isAdult description nextAiringEpisode { episode } } } } } }`
    const RELATIONS = `query ($id: Int) { Media(id: $id) { id relations { edges { relationType(version: 2) node { id format title { userPreferred english romaji native } startDate { year month day } } } } } }`
    const lists = {}
    const relations = {}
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
        screen: { navigateTo: (path, q) => window.open("https://anilist.co/" + (path.indexOf("manga") >= 0 ? "manga/" : "anime/") + q.id, "_blank", "noopener") },
    }) }
    const $storage = { get: (k) => store.get(user.toLowerCase() + ":" + k), set: (k, v) => store.set(user.toLowerCase() + ":" + k, v) }
    const $anilist = { getRawAnimeCollection: () => lists.ANIME, getRawMangaCollection: () => lists.MANGA, getAnimeDetails: details, getMangaDetails: details }

    async function load(msg) {
        const type = msg.type === "MANGA" ? "MANGA" : "ANIME"
        try {
            if (!lists[type] || String(msg.fresh) === "true") await fetchList(user, type)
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

    // ---- Start screen and header ----
    const LOGO = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="#e5e7eb" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/></svg>`
    document.addEventListener("DOMContentLoaded", () => {
        const app = document.getElementById("app")
        const top = document.createElement("div")
        top.id = "site"
        top.innerHTML = LOGO(26) + '<b>Headspin</b><span class="muted" id="who"></span><button class="link" id="change">Change</button>'
        const start = document.createElement("div")
        start.id = "start"
        start.innerHTML = LOGO(64) + `<h1>What are you watching next?</h1><div class="muted">Spin a wheel or flip a card, picked from your AniList.</div>
            <form><input id="user" aria-label="AniList username" placeholder="AniList username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" required><button class="btn main" id="go">Go</button></form>
            <div id="problem" role="alert"></div><div class="muted">No login needed. Your list has to be public.</div>`
        app.before(top, start)
        const show = () => {
            app.hidden = top.hidden = !user
            start.hidden = !!user
            document.getElementById("who").textContent = user
            if (user) run()
            else document.getElementById("user").value = store.get("last") || ""
        }
        start.querySelector("form").onsubmit = async (e) => {
            e.preventDefault()
            const name = document.getElementById("user").value.trim().replace(/^@/, "").replace(/^https?:\/\/anilist\.co\/user\/([^/]+).*$/i, "$1")
            const go = document.getElementById("go"), problem = document.getElementById("problem")
            if (!name || go.disabled) return
            go.disabled = true
            go.textContent = "Loading\u2026"
            problem.textContent = ""
            try {
                await fetchList(name, "ANIME")
                user = name
                store.set("user", name)
                store.set("last", name)
                show()
            } catch (err) {
                problem.textContent = err.message
            }
            go.disabled = false
            go.textContent = "Go"
        }
        document.getElementById("change").onclick = () => { store.remove("user"); location.reload() }
        show()
    })
})()
