// node build.js  ->  writes spin-wheel.json, the file Seanime loads
const fs = require("fs")
const path = require("path")
const read = (f) => fs.readFileSync(path.join(__dirname, "src", f), "utf8")
const rules = read("rules.js").trim()
// Seanime only shows pictures whose address ends in an image extension, hence "#.png".
const icon = "data:image/svg+xml," + encodeURIComponent(read("icon.svg").trim()) + "#.png"
const page = read("page.html").replace("__RULES__", () => rules)
const payload = read("plugin.js").replace("__RULES__", () => rules).replace("__ICON__", () => icon).replace("__PAGE__", () => JSON.stringify(page))
fs.writeFileSync(path.join(__dirname, "spin-wheel.json"), JSON.stringify({
    id: "spin-wheel",
    name: "Headspin",
    version: "1.12.0",
    manifestURI: "https://raw.githubusercontent.com/curoshi/Seanime-headspin/main/spin-wheel.json",
    language: "javascript",
    type: "plugin",
    description: "Spin a wheel to pick your next anime or manga from your AniList lists.",
    author: "curoshi",
    icon,
    website: "https://github.com/curoshi/Seanime-headspin",
    lang: "en",
    payload,
    plugin: { version: "1", permissions: { scopes: ["anilist", "storage"] } },
}, null, 2))
