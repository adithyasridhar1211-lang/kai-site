# Kai site

The public site for Kai, an Android app for learning Indian Sign Language (B.Des thesis, PES Institute of Design).
Plain HTML and CSS, no build step; Vercel serves the folder as it is.

- `index.html`: the product home page.
- `privacy.html`: the privacy notice Google sign-in links to.
- `assets/site.css`: the clay-on-Steel look shared by every page (same recipe as the app and the poster).
- `assets/screens/`: app screenshots (Kai 0.30.1, Galaxy S26+), 720 px wide, WebP.
- `assets/fonts/`: Roboto, self-hosted so the site makes no third-party requests.

Local preview: `python -m http.server 5192` in this folder, then open http://localhost:5192.
