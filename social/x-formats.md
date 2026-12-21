# X native posts (xpack.formats)

The owner's personal X account is being grown for reach and X creator payouts. X pays for Premium users' views of
ORIGINAL posts on the home feed, and posts with links travel less. So the 3 daily `xpack.formats` posts are
**native**: no link in the post, no "The Hour Brief" mention, written for a global audience. They don't have to be
about the brief at all. A link, if one helps, goes in `reply` (the owner posts it as a self-reply).

Telegram sends them at 10:00, 15:00 and 18:00 IST (api/_kit.js sendNative), one each.

## Rules (never break)
- Facts, numbers, names: only from today's edition, the archive, or social/x-life.md (the owner's own true facts).
  Never invent an experience, a quote, an opinion the owner holds, or a number. If x-life.md has nothing that fits,
  write news-based posts.
- No "I" claims about the owner's life unless the fact is in social/x-life.md. Never "I build/run The Hour Brief".
- Say "markets", not "Indian markets". Plain words, short lines, no hashtags, at most 1 emoji.
- At most 270 characters. No link in `text`.
- Each post must pass: would a stranger get it? would I stop for line 1? who sends it to whom (fill `sendsTo`)?

## Daily mix
- **save** (bookmarks): a list or rules people keep.
- **reply** (conversation): a question with a mirror in it, or a side to pick.
- **reach** (spread): a surprising number, a ranking someone will argue with, or a breaking-news breakdown.
Don't reuse a shape id from the last 7 days' social/*.json `xpack.formats`, unless "What we've learned" in
social/x-handoff.md lists it as a winner (then reuse the SHAPE with a new topic: change the topic, not the shape).

## Shapes (first lines that performed on X; fill the blanks with real facts)
### save
- S1 · "[N] numbers from this week that explain [shift]:" + list
- S2 · "If you're a [role], study [company]'s [move]. The mechanic:" + 3 lines
- S3 · "[N] questions to ask before you [buy/build/invest in X]"
- S4 · "Stop [common habit]. Do [better way] instead." (wrong instruction, explained in line 2)
- S5 · "[N] rules [company/market] just taught us about [topic]"
- S6 · "Cheat sheet: [topic] in [N] lines"
- S7 · "Put this in your AI assistant: \"[exact prompt]\"" (prompts about reading news/markets/AI)
- S8 · "[Paid tool] charges for this. [Free tool] does it free. Here's how:" + steps (only real, checkable tools)
- S9 · "Things that were normal in [year] and look insane today:" (from a story's history)
### reply
- R1 · "Old moat: [x]. Current moat: [y]. Next moat: [z]?"
- R2 · "[Thing] was dismissed as [old criticism]. Today: [fact]. What's being dismissed now?"
- R3 · "How are you handling [big shift from today's news]?"
- R4 · "[Popular claim]. The numbers say [fact]. Who's right?"
- R5 · "Choose one: [A] or [B]. You can't have both." (both from a real story)
- R6 · "You have $[N] and one weekend. What do you [buy/learn/build]?" (tied to a story)
- R7 · "How [exposed/cooked/ready] is your [job/city/portfolio] for [today's shift]?"
### reach
- X1 · "Breaking down [launch/announcement] in [N] lines:"
- X2 · "[Shocking ratio or record]. Here's what's underneath it:"
- X3 · "[Old asset] is becoming disposable. [Edge] is the new moat."
- X4 · "The most overrated [companies/jobs/AI tools/markets] right now, ranked:" (reasons from the news)
- X5 · "Someone will build a business cleaning up after [hot trend]. Today's sign: [fact]"
- X6 · "It took [company] [time] to [A] and [time] to [B]." (uncomfortable number pair)
- X7 · "Honest notes on what happened in [AI/markets/business] this week:" + 3 lines
### personal (only when social/x-life.md has the fact)
- P1 · Four lines: a number fact · what the owner is in two words · what they are doing, oddity kept · who they want to meet
- P2 · "I was wrong about [x] for [N] years." / "Nobody warned me that [x]."
- P3 · "Things I learned after [N] years of [x]:"

## Fields
`{ "id": "S4", "goal": "save|reply|reach", "text": "...", "sendsTo": "a friend who trades because they ...", "reply": "optional self-reply, may hold one https://www.thehourbrief.com link" }`
