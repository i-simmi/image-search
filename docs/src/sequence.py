"""Sequence: one description, from the browser through the API, Claude and Unsplash, and back."""
from scene import Sequence

s = Sequence("sequence", 1240, 650, "One description, end to end", [
    ("Browser", "the page", "input"),
    ("API", "Hono server", "action"),
    ("Claude", "reads the request", "action"),
    ("Unsplash", "photo search", "data"),
], margin=40, head_w=220)

s.message(0, 1, 170, "POST /api/interpret with the sentence", 1, mono=True)
s.self_call(1, 200, "check length, rate and budget", 2)
s.message(1, 2, 252, "JSON schema request, text in a tag", 3)
s.message(2, 1, 292, "JSON answer and token counts", 4, reply=True)
s.self_call(1, 322, "check JSON, or use the rules", 5)
s.message(1, 0, 362, "filters, explanation and cost", 6, reply=True)
s.message(0, 1, 402, "GET /api/photos with the chosen filters", 7, mono=True)
s.message(1, 3, 442, "search/photos with the key in a header", 8, mono=True)
s.message(3, 1, 482, "matching photos and attribution", 9, reply=True)
s.message(1, 0, 522, "one page of photos, without the key", 10, reply=True)

s.note(20, 560, 1200, 88, [
    "The keys travel only from the API to Claude and to Unsplash. The browser receives answers, never a key.",
    "Each photo's image URL is loaded by the browser from Unsplash, so the API never copies a photo.",
], title="What the browser never gets")

s.finish("UML sequence for one description. The browser posts the sentence to the API. The API checks length, "
         "rate and budget, asks Claude for filters in a structured format, and checks the answer. It falls back "
         "to the word rules when the answer is refused or unusable. The browser then asks for photos, and the API "
         "calls Unsplash with the key in a header and returns one page of results.")
