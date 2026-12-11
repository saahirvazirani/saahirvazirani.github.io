# Saahir Vazirani
<!-- impeccable:product-schema 1 -->

## Platform
web

## Purpose
Saahir's personal website presents his AI safety, entrepreneurship, policy,
research, public work, education, honors, and writing.

## Confirmed Constraints
- Preserve the current substantive content and all research and project links.
- Keep the existing GitHub Pages deployment and local blog publishing workflow.
- Preserve the Substack integration and a recoverable copy of the old site.
- Contact email: saahir@princeton.edu.
- User-requested direction: a minimal one-page portfolio with persistent light and
  dark modes, a personal notebook feel, Bricolage Grotesque headings, and selective
  bold emphasis, while preserving the site's blue-and-black identity.
- Opening positioning: technical and policy background, exploring embodied AI.
- The default view is a compact desktop overview. Extended mode retains the full
  portfolio; project links open it at the corresponding detail. Mobile scrolls naturally.
- Optional little helper strolls smoothly in the margins, watches the pointer,
  and offers hints. Visitors can send it home or press Escape at any time.

## Evidence
Existing index.html, blogs.html, blogs/posts.js, and blogs/substack.js are the
content source of truth for this visual redesign. Do not invent credentials.

## Implementation
Static HTML, CSS, and JavaScript, built for GitHub Pages with a small Node-based
writing pipeline. The site itself does not require a server or JavaScript for
its article content.
The homepage is the complete portfolio: it introduces Saahir, then presents selected
work, research and technical projects, experience and public service, education,
honors, training, contact, and recent writing in one continuous document. The writing
index, article permalinks, and legacy section routes remain available.
The inferred primary audience is potential collaborators in AI safety and policy;
this audience is an implementation assumption, not a new biographical claim.
