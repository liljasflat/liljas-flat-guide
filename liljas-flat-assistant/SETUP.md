# Lilja's Flat — Guest Assistant — Setup Guide

A multilingual AI guest concierge for liljasflat.com. It answers questions about the
apartment and the area from your guide content, replies in the guest's own language,
and links places to Google Maps.

## What's in this folder

| File | What it is |
|---|---|
| `index.html` | The chat interface (the part guests see) |
| `knowledge/facts.js` | The guest facts. This is the file to edit |
| `knowledge/rules.js` | Hard limits the assistant must not break |
| `netlify/functions/chat.js` | The backend — holds the API key and sends the prompt |
| `scripts/check-banned-claims.js` | Fails if an outdated claim sneaks back in |
| `netlify.toml` | Netlify configuration |
| `wordpress-embed.html` | The floating-bubble snippet for liljasflat.com |
| `SETUP.md` | This guide |

The architecture: the whole bot lives on **Netlify** (free). Your **API key stays on the
server**, never in the browser. WordPress just gets a tiny launcher that opens the bot
in a bubble. This sidesteps the WordPress.com plugin and content-filter limits.

---

## Step 1 — Get an Anthropic API key (5 min)

This is separate from your Claude subscription — API usage is billed as pay-as-you-go.

1. Go to **console.anthropic.com** and sign in.
2. **Settings → Billing** → add a payment method and (recommended) set a **monthly spend
   limit**, e.g. €10. The bot is cheap, but a cap means zero surprises.
3. **Settings → API keys → Create key**. Copy it (starts with `sk-ant-...`).
   You'll paste it into Netlify in Step 3 — keep it private, never put it on the website.

---

## Step 2 — Deploy to Netlify (5 min)

1. Create a free account at **app.netlify.com**.
2. Go to **app.netlify.com/drop**.
3. Drag this whole **folder** (the one containing `index.html` and the `netlify` folder)
   onto the drop area. Netlify deploys it and gives you a URL like
   `https://random-name-123.netlify.app`.
4. Optional: **Site configuration → Change site name** to make it tidy, e.g.
   `liljas-flat-guide.netlify.app`.

---

## Step 3 — Add your API key, then redeploy

1. In your new site: **Site configuration → Environment variables → Add a variable**.
2. Key: `ANTHROPIC_API_KEY`  ·  Value: your `sk-ant-...` key. Save.
3. **Deploys → Trigger deploy → Deploy site** (the function needs a fresh deploy to see
   the key).

---

## Step 4 — Test it

Open your Netlify URL. Ask "What time is check-in?", "Best beach near the flat?", then try
a question in Italian or Icelandic. If you get a message about a missing key, repeat Step 3.

This URL is shareable on its own — perfect for a "DM us for the guide" Instagram trigger
or a button on your /go/ link-in-bio page.

---

## Step 5 — Add the bubble to liljasflat.com

1. Open `wordpress-embed.html`. `BOT_URL` is already set to
   `https://liljas-flat-guide.netlify.app`. Change it only if the site address changes.
2. Add it to the site one of two ways:
   - **One page** (e.g. homepage or the guide): edit the page → add a **Custom HTML**
     block at the bottom → paste the snippet.
   - **Sitewide** (bubble on every page): in the Site Editor, open the **Footer** template
     part and add the Custom HTML block there.

The bubble appears bottom-right; clicking it opens the assistant.

> Tip: I can inject this for you via the WordPress tools once you've got the Netlify URL —
> just send it over.

---

## Keeping it current

Guest facts live in **`knowledge/facts.js`**. The limits the assistant must not break
live in **`knowledge/rules.js`** and override the facts. The function only joins the two
and sends them.

Edit `knowledge/facts.js`, then check the repo before you redeploy:

```bash
node scripts/check-banned-claims.js
```

The script searches every file except the limits file for the claims the assistant
must not make, and it checks that the system prompt still states those limits. Fix
whatever it prints, then redeploy (drag the folder to the same site again, or push
to GitHub if the site is connected).

If a detail is not on the live Guest Guide or The Local Source, leave it out. The
assistant is told to say it is not sure and to point the guest to the Guide or to
the booking contact.

## Cost

Using the Haiku model (the default), a typical guest conversation costs well under one
cent. Even a busy month is a few euros. To make replies a touch richer, change the `model`
line in `chat.js` to a Sonnet model — slightly higher cost per message.

## Optional — assistant.liljasflat.com

If you'd like the bot on your own subdomain instead of the netlify.app address: in Netlify,
**Domain management → Add a domain**, enter `assistant.liljasflat.com`, and add the CNAME
record it shows you at your DNS provider. Then update `BOT_URL` in the embed to match.
