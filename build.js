// node build.js  ->  writes spin-wheel.json, the file Seanime loads, and docs/, the website
const fs = require("fs")
const path = require("path")
const read = (f) => fs.readFileSync(path.join(__dirname, "src", f), "utf8")
const rules = read("rules.js").trim()
// Seanime only shows pictures whose address ends in an image extension, hence "#.png".
const icon = "data:image/svg+xml," + encodeURIComponent(read("icon.svg").trim()) + "#.png"
const page = read("page.html").replace("__RULES__", () => rules).replace("<!--HEAD-->\n", "")
const plugin = (html) => read("plugin.js").replace("__RULES__", () => rules).replace("__ICON__", () => icon).replace("__PAGE__", () => JSON.stringify(html))
const payload = plugin(page)
fs.writeFileSync(path.join(__dirname, "spin-wheel.json"), JSON.stringify({
    id: "spin-wheel",
    name: "Headspin",
    version: "1.23.3",
    manifestURI: "https://raw.githubusercontent.com/curoshi/Seanime-headspin/main/spin-wheel.json",
    language: "javascript",
    type: "plugin",
    description: "Spin a wheel or flip a card to pick your next anime or manga, from your lists or all of AniList.",
    author: "curoshi",
    icon,
    website: "https://github.com/curoshi/Seanime-headspin",
    lang: "en",
    payload,
    plugin: { version: "1", permissions: { scopes: ["anilist", "storage"] } },
}, null, 2))


// The website: the same page and plugin, with src/site.js standing in for Seanime.
const site = read("page.html")
    .replace("__RULES__", () => rules)
    .replace("<!--HEAD-->", () => read("site.html").trim())
    .replace("<script>", () => "<script>\n" + read("site.js").replace("__PLUGIN__", () => plugin("")) + "</script>\n<script>")
fs.mkdirSync(path.join(__dirname, "docs"), { recursive: true })
fs.writeFileSync(path.join(__dirname, "docs", "index.html"), site)
