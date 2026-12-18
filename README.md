# Galaxy Interiors

An image-rich, responsive interior-design website covering residential,
commercial, renovation, design and turnkey services.

This repository contains the complete pre-rendered website. The HTML pages,
compiled `_next` assets, photographs, fonts, the 3D home-tour assets and 360° assets
are included; no npm build is required to preview it.

## Local preview

Requires Python 3:

```sh
python scripts/preview_site.py
```

Open http://127.0.0.1:8010/.

## Studio details and production metadata

Configure the actual phone, WhatsApp, email, address, service cities and HTTPS
domain in `assets/studio-profile.json`. Optional team details also use this file.
Then run:

```sh
python scripts/prepare_launch.py
```

This regenerates production metadata and the sitemap; it does not publish the
site. Until a production domain is configured, the supplied export is marked
`noindex, nofollow`, with preview-only canonical URLs and robots settings.

The contact form prepares a local reviewable brief with copy/share/download
options. Email and WhatsApp destinations appear only when real studio details
are configured. No server-side enquiry delivery is included.

Portfolio imagery is labelled as illustrative design concepts, rather than
completed client projects. Replace it with verified completed-work evidence
where appropriate.

## Checks and maintenance

With the local preview running:

```sh
python scripts/verify_audit_fixes.py
node scripts/test_brief_sharing.cjs
```

Node.js is needed for the second command. `scripts/apply_audit_fixes.py` maintains
the additional service content and metadata. `scripts/sync_home_footer.cjs`
keeps exported homepage footer markup aligned with its compiled React component.

Local audit screenshots, large backups and machine-specific settings are excluded
from Git. The small verification baseline and design manifests are retained.
