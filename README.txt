Changed files for Content-repurpose-text
=======================================
Copy each file over the file at the same path in your repo (paths are kept).

server.ts                          new /api/gemini/repurpose-tones endpoint
src/services/repurposeAi.ts        new tone-only rewrite functions
src/components/RepurposeScreen.tsx Repurpose rewritten: tones only, no platform picker
src/data/readyContent.json         removed repeats, added 22 new posts (10 fresh + 12 Most Asked)
src/data/sgCalendarPack.json       removed 7 repeated Month 2 posts
src/data/readyContent.ts           added Most Asked section, dynamic SG count

Or apply everything at once from the repo folder:
  git apply full-update.patch
