"""Architecture: the browser, the API, Claude and Unsplash, and where each key lives."""
from scene import Scene

c = Scene("architecture", 1240, 600, "The parts and where each key lives")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 290

c.node(X[0], TOP, W, H, "Browser page", ["React and Vite, built once", "Holds no keys"], "browser")
c.node(X[1], TOP, W, H, "API server", ["Holds both keys, server side", "Checks, limits, caches"], "process", "action")
c.node(X[2], TOP, W, H, "Claude model", ["Reads a request into JSON", "Used when a key is set"], "cloud", "action")
c.node(X[3], TOP, W, H, "Unsplash API", ["Search and download tracking", "Needs the access key"], "plug", "action")
c.node(X[0], LOW, W, H, "Unsplash images", ["Served from Unsplash's host", "Hotlinked, never re-hosted"], "file", "data")

c.link([(X[0] + W, TOP + H / 2), (X[1], TOP + H / 2)], "requests", (X[0] + W + 36, TOP + H / 2 - 12), None)
c.link([(X[1] + W, TOP + H / 2), (X[2], TOP + H / 2)], "model call", (X[1] + W + 36, TOP + H / 2 - 12), None)
c.link([(X[2] + W, TOP + H / 2), (X[3], TOP + H / 2)], "photo calls", (X[2] + W + 36, TOP + H / 2 - 12), None)
c.link([(X[0] + W / 2, TOP + H), (X[0] + W / 2, LOW)], "img src", (X[0] + W / 2 + 44, 252), None)

c.note(20, 440, 1200, 120, [
    "ANTHROPIC_API_KEY and UNSPLASH_ACCESS_KEY are read by the API server at start-up, from its environment or .env.",
    "The browser receives only the API's own answers. It never sees a key, and it cannot make the API call a URL of its choice.",
    "Photo images load straight from Unsplash's image host, as its guidelines ask. The API never copies them.",
], title="Where each key lives")

c.finish("The browser page talks only to the API server. The API calls Claude to read a sentence into search "
         "filters when a key is set, and calls Unsplash to search and to report downloads. Both keys stay on the "
         "server. The browser loads photo images directly from Unsplash's image host.")
