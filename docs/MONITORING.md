# Analytics, search and monitoring setup

What the code does by itself, and the accounts only you can create.

| Item | In the code | You must do |
| --- | --- | --- |
| Google Analytics 4 | Loads only when `NEXT_PUBLIC_GA_ID` is set; sends page views and sign_up, generate_lead and submit_application events; respects Do Not Track | Create a GA4 property and set the ID on Vercel |
| Google Search Console | `sitemap.xml`, `robots.txt`, verification tag from `NEXT_PUBLIC_GSC_VERIFICATION` | Add the property, verify it, submit the sitemap |
| Website traffic | Own page-view counter (visitors, page views, top pages, sources) in Website, Reports | Nothing |
| User registration tracking | New organizations per day from the database, plus a sign_up event | Nothing |
| Customer conversion | Visit-to-sign-up rate, also per source (use `?utm_source=` on links) | Nothing |
| Error and uptime monitoring | Server 500s and browser errors saved and listed in Reports; `/health` and `/health/ready` endpoints | Create a free UptimeRobot (or similar) monitor |
| Admin dashboard reports | Website, Reports, with CSV download | Nothing |
| Daily user acquisition report | Day-by-day table and CSV in the same screen | Nothing |
| Customer feedback | Feedback button on every page, inbox under Website, Feedback | Nothing |

Limits: the own counter is approximate (browsers that block requests or send Do Not Track are not counted, and bots are filtered by name). Nothing is emailed: someone has to open the Reports screen. The report queries have not been run against a real MongoDB in the test sandbox.
