"""Workflow: from a plain sentence to photos a visitor can credit, with the places it stops."""
from scene import Scene

c = Scene("workflow", 1240, 630, "From a sentence to photos you can credit")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 290

c.node(X[0], TOP, W, H, "Describe the photo", ["A sentence in your words", "or plain keywords"], "person")
c.node(X[1], TOP, W, H, "Check the request", ["Empty or too long: stop", "Rate or budget used up: stop"], "shield", "action")
c.node(X[2], TOP, W, H, "Read into filters", ["Claude reads it, with a key", "Refusal or bad answer: rules"], "cloud", "action")
c.node(X[3], TOP, W, H, "Show the filters", ["Chips you can correct", "Explanation and its source"], "browser")

c.node(X[3], LOW, W, H, "Search Unsplash", ["Live search with a key", "Samples without one"], "plug", "action")
c.node(X[2], LOW, W, H, "Photos come back", ["Each photo keeps its name", "Links carry the utm tags"], "file", "data")
c.node(X[1], LOW, W, H, "Browse and download", ["Load more for the next page", "Download reported first"], "person", "data")

mid_top, mid_low = TOP + H / 2, LOW + H / 2
for i, label in enumerate(["sentence", "allowed", "reading"]):
    c.link([(X[i] + W, mid_top), (X[i + 1], mid_top)], label, (X[i] + W + 36, mid_top - 12), None)
    c.step(X[i] + W + 36, mid_top + 24, i + 1)
c.link([(X[3] + W / 2, TOP + H), (X[3] + W / 2, LOW)], "you search", (X[3] + W / 2 + 44, 252), None)
c.step(X[3] + W / 2 - 24, 248, 4)
for n, (i, label) in enumerate([(3, "request"), (2, "photos")], start=5):
    c.link([(X[i], mid_low), (X[i - 1] + W, mid_low)], label, (X[i] - 36, mid_low - 12), None)
    c.step(X[i] - 36, mid_low + 24, n)

c.note(20, 458, 1200, 134, [
    "Empty or too long text: a 400 with a message, and nothing else runs.",
    "Rate limit or today's model budget used up: a 429. Keyword search still works.",
    "Model refusal, cut-off or bad answer: the word rules read the request, and the page says which.",
    "No Unsplash key: the results are locally generated placeholders, labelled as such.",
], title="Where the flow stops, by design")

c.finish("A visitor describes a photo in a sentence, or types keywords. The API checks the request for "
         "length, rate and budget. Claude reads the sentence into search filters when a key is set; a refusal "
         "or a bad answer falls back to word rules. The visitor sees the filters as chips and can change them. "
         "The search goes to Unsplash, and each photo comes back with its photographer's name and links. "
         "Empty input, the rate limit, the daily budget, and a missing key each stop or change the flow as written.")
