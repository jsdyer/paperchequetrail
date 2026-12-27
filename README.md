# Paper Cheque Trail

[Play Which pile is worth more?](https://coolcode.ca/paperchequetrail/#piles=july&view=play) · [Reveal July 2026](https://coolcode.ca/paperchequetrail/#piles=july&view=answer) · [Open the payment ledger](https://coolcode.ca/paperchequetrail/#ranking)

[See the latest top 20](https://coolcode.ca/paperchequetrail/rankings/) or rank any month on the interactive ledger. Compare any two federal department and payment-product combinations by month. The comparison opens with Old Age Security and the Canada Pension Plan. Choose cheque counts, cheque value in Canadian dollars, the fraction of payments issued by cheque, or the fraction of their dollar value.

<!-- coolcode:guide -->
Which pile is worth more? Pick between 57 accounts payable cheques and 166,450 Old Age Security cheques issued in July 2026. Reveal the totals and average per cheque, then tap September to see the winner change. See both histories opens the exact rows in the ledger.
Rank programs by cheque count, value or share. Choose the top 10, top 20 or every result, then select a program to chart its history. In October 2026, Old Age Security issued 172,555 cheques among 7,554,966 payments. Switch to count share to see 2.28%, compare it with CPP and open the monthly values for the source row behind either figure.
Open Return to sender for 2025–26 domestic cheques. GST/HST credits accounted for 105,433 returns. Switch to face value or open a month to check the exact post-issue CSV rows.
<!-- /coolcode:guide -->

## Which pile is worth more?

Pick a stack to see two domestic cheque totals, their dollar gap and the average per cheque. Choose a different month, change the pair or try **Next round**. The address preserves whether the answer is showing. **Hide answer** restores the question for sharing. Existing links to rankings, comparisons or the mail tray bypass the game.

Each pile covers one department and product. In July 2026, department 079 issued 57 accounts payable cheques worth $248,138,418.14. Department 014 issued 166,450 Old Age Security cheques worth $158,706,329.97. Those 57 cheques totalled $89,432,088.17 more. [Chart both rows](https://coolcode.ca/paperchequetrail/?period=2026-07&first=079-4000000000&second=014-3020000000&measure=amount#compare) to check the CSV row numbers or download the history. Electronic payments are excluded from the game.

The drawings illustrate relative counts with at least one visible sheet. The bars show total cheque values from zero to the higher total. The average divides that total by the number of cheques and rounds to cents. Individual amounts are unavailable. The arrows show which side led in each playable month of the selected calendar year. The game skips missing records, nonpositive counts or amounts, and ties in total value.

The build embeds only count, integer cents and CSV row number for six series from the existing domestic issuance snapshot. Four pairs cover accounts payable and Old Age Security, Old Age Security and Canada Pension Plan, GST/HST credits and Ontario Child Benefit, and Employment Insurance and GST/HST credits. Choosing a pile requires no extra request and does not store your guess.

## Using the ledger

The cheque beside the ledger heading shows the first matching row in the current sort order. Choose **View history** to chart that program. Use the arrows beside the month to step through the edition or **Latest** to return to its last month. **Clear search & minimum** keeps your month, measure, order and display limit.

Change the month or measure directly above the program selectors to update both the ranking and the comparison. Tap the chart or use the slider and its arrow keys to read exact monthly figures for either series. Inspecting a point leaves the selected period, shared URL and CSV downloads unchanged.

## Reading the results

Each published record represents one department, one payment product and one fiscal month. April is month 1. The page preserves department numbers and product codes, including leading zeros, and follows the federal product dictionary where a name is available. The picker includes every combination in the edition, including discontinued and short-lived series.

Cheque count share divides cheque count by all payment counts in the same record. Value share uses the corresponding dollar amounts. A published zero is distinct from an unavailable month or an undefined share with a zero denominator. A record measures payments issued. The file cannot identify a unique recipient, a delivery date or when a cheque was cashed. The product dictionary also identifies electronic debit products in some other categories.

Sort either way, search by name or code and set a minimum number of payments to put small programs in context. Equal values share a rank. The display limit counts rows, so a tie can extend past the last visible row. Missing measures are excluded and reported zeros remain eligible. Download the visible ranking as CSV.

Each record links to its row number in the published CSV. Download the selected series to keep the record numbers, fiscal periods, exact integer cents, counts and program identifiers. The current view can be shared by copying its URL. The comparison loads from the project's own static files.

## Sources and maintenance

[Government of Canada — Domestic Payments](https://open.canada.ca/data/en/dataset/e19d7468-6f95-475a-bcfc-4141cad76268) · [Download the CSV](https://donnees-data.tpsgc-pwgsc.gc.ca/ba1/domestiquespaie-domesticpay/domestiquespaie-domesticpay.csv) · [Payment-product definitions](https://donnees-data.tpsgc-pwgsc.gc.ca/ba1/domestiquespaie-domesticpay/soutien-support-eng.html) · [Parliamentary written question Q-663](https://www.ourcommons.ca/written-questions/45-1/Q-663).

The launch edition contains 20,677 source rows, 243 department/product combinations and 103 calendar months from April 2018 through October 2026. The app displays the current edition’s dates. Source row numbers can move in later versions. The index publishes a SHA-256 digest of the federal CSV.

The build generates one ranking file per month, a static latest-month page covering all four measures and a sitemap. These update with the ordinary refresh.

A monthly GitHub Actions job retrieves both federal files, validates the schema, unique keys, fiscal intervals and payment-method totals, saves the validated edition and deploys it. The compressed source snapshot is versioned so checks and ordinary builds work offline. A failed import stops deployment.

Run `python scripts/refresh.py` for a fresh edition, `node --test tests/*.test.mjs` and `python -m unittest discover -s tests` for checks, and `python scripts/build.py` to build. Preview with `python -m http.server --directory dist`.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/paperchequetrail/actions) with the [published freshness data](https://coolcode.ca/paperchequetrail/data/index.json).
<!-- /schedule-reliability -->

## Return to sender

[Open the mail tray](https://coolcode.ca/paperchequetrail/?trayYear=2025-2026#mail). The separate [Receiver General post-issue file](https://open.canada.ca/data/en/dataset/54a335e7-13d1-4ccd-babf-f83f7248a4ca) reports activity on payment attempts. Compare returns, cancellations, reproductions after failed delivery and duplicates where the earlier attempt has yet to return. One payment may have multiple attempts. No return rate or unpaid balance can be inferred by joining these totals to issuance.

`python3 scripts/refresh.py` checks both editions in the existing monthly workflow. Keep the post-issue CSV and product guide URLs in `scripts/postissue.py`. All fiscal years, scopes and product choices derive from the validated data. Run the checks above before committing both archives. The post-issue archive stores its own retrieval date, hashes, integer cents, codes and CSV row numbers. Earlier versions stay in Git. Missing identifiers or loss of prior coverage stop publication. The build splits the data by fiscal year and scope for fast browsing. The fiscal download contains counts and CAD cents across the selected program and scope. Import product and department identifiers as text to preserve leading zeros. The link keeps mail tray filters separately from issuance controls.
