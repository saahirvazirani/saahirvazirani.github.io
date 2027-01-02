# Blog Post Request

Send me a completed copy of this template whenever you want a post added.

```text
Title: Your post title
Date: YYYY-MM-DD
Summary: One sentence for the blog index.
Slug (optional): a-stable-url-for-this-post
Original publication URL (optional): https://example.com/your-post

Body:
First paragraph.

Second paragraph.

Optional links:
- Link text: https://example.com
```

I will format the post, assign a permanent slug if you omit one, add it to
`blogs/posts.js`, and push the updated site. Once published, keep the slug even
if the title changes so existing links continue to work.

## Automatic Substack imports

Public posts from Salvages by Saahir and Abundant Intelligence, So What? are
checked every six hours by GitHub Pages. New posts do not need this template.

The sync uses curl with a Node fallback. Both publications must return valid
feeds, including a valid empty feed for a publication with no public posts.
If either fails, the sync step reports failure and previously imported posts remain intact.
Pages still deploys unrelated website updates with saved posts and an explicit workflow warning;
the public status report records the failed refresh rather than claiming the feed is current.

Each successful deployment publishes `/substack-status.json` with the actual
check time, publication results, feed post counts, and HTTP client used.
The GitHub Actions summary shows the same per-publication results.
