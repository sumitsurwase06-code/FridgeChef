# Phase 16.6 frontend performance

## Measured build sizes

These are local Vite production builds. The initial row counts the scripts and module preloads listed in the generated HTML. A page can request additional chunks, styles, fonts, data and images.

| Asset group | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Initial JavaScript | 562.84 kB | 438.29 kB | 22.1% |
| Initial JavaScript, gzip | 184.09 kB | 143.41 kB | 22.1% |
| All JavaScript chunks | 1,376.82 kB | 865.81 kB | 37.1% |
| 102 full-size catalog images | 5,391.42 kB | 3,594.86 kB | 33.3% |

The new 102 thumbnails together weigh 671.52 kB. Full-size and thumbnail WebP assets together weigh 4,266.38 kB. Sizes use decimal units. Browser timings depend on the device, network and hosting configuration.

## Changes

- The framework has its own stable chunk. Recipe details load when opened. CSS handles the landing page, onboarding, controls and scanner animations with reduced-motion support. The dashboard renders its seven daily bars with HTML and CSS alongside the screen reader list.
- React can skip rendering unchanged kitchen reports, chat turn contents and recipe photos. The build no longer bundles Framer Motion or Recharts.
- Sharp runs during production builds to generate 406-pixel catalog photos and 144-pixel thumbnails. Development serves the original JPEGs. Private uploaded photos continue to use authenticated requests and temporary object URLs.
- A failed module download gets one retry after 350 ms while online. A persistent failure offers a user-controlled reload. Browsers can retain a failed import until reload. Application exceptions and offline failures receive no automatic retry.

## Verification

Run these commands from the project root after installing dependencies.

```powershell
npm run build
npm --prefix frontend run metrics
npm --prefix frontend run test:performance
npm run lint:frontend
npm run test:frontend
npm run audit:ui
```

The metrics script reads the current build in `frontend/dist`. It checks the initial and total JavaScript budgets, thumbnail coverage and recipe dialog splitting. The browser audit decodes both variants of each catalog image, checks the waste chart and runs the UI and accessibility workflows.

## Deployment

Vite preview revalidates HTML and marks existing fingerprinted assets immutable for a year. Hosts supporting `_headers` can use the file copied into the build. For other hosts configure equivalent response headers and verify the deployed responses. Reserve `/assets/` for fingerprinted public files. Revalidate HTML on nested routes too. Keep private API responses outside the public cache policy.

Publish hashed assets before switching the HTML to a new version. Retain the previous release's assets during rollout so open tabs can load deferred screens.
