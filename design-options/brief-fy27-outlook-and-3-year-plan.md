# Brief: two new dashboard pages, "FY27 Outlook" and "3-Year Plan"

*The prompt I wrote for myself before building, from the user's request on 1 Dec 2026.*

## Who reads it and why
- **Readers:** the CEO reviews it, then investors see it.
- **Questions an investor asks:**
  - How big does this get, and when does it make money?
  - How much capital does it need?
  - When do I get paid back, and what if RTD under-delivers?
- **Questions the CEO asks:** what does this year look like on an accrual basis, with and without the pipeline?
- **Accuracy:** every figure must be traceable to a cell in the source workbook. No figure is typed by hand.

## Sources (one workbook per page, never mixed)
| Page | Workbook | What is used |
|---|---|---|
| FY27 Outlook | `TMC_Integrated_PL_Cashflow_Nov_30th.xlsx` | `P&L Summary` rows 8–64 (Apr-26 to Mar-27). `RF Notes` gives the method and the open points. |
| 3-Year Plan | `3 year_projections_2027-30_-_V2_(actuals_to_Oct-26).xlsx` | `P&L`, `Cashflow Model` (base case plus RTD at 75% and 50%), `Repayment Schedule`, `Marketing Budget`, `Assumptions`, `Cost Buildup` (escalations), `Pipeline Buildup` (unit assumptions) |

**Hard rules**
- These pages never read `dashboard-data.js`, and the existing pages never read these files.
- The Integrated file's cash section (the Dec-1 cash flow) is **not** shown. Cash belongs to the Cash flow pages, which use the 23 Nov file, so the two would disagree.
- The `3 year JV model` sheet and the JV support sheets (`Assumption Sheet`, `Working (Revenue)`) are a separate JV model and are not consolidated into TMC's P&L. Leave them out and tell the user.

## Extraction (repeatable: re-sharing a file means re-running one command)
- **Script:** `tools/build_plan_data.py` opens a **copy** of each workbook.
- **FY27 Outlook:**
  - Excel recalculates the P&L Summary for all 16 pipeline combinations (B2B × RTD: none, Highly, +Medium, +All) by setting `Cashflow!B1/B2`.
  - The full recalculation must equal Excel's cached values (gap 0).
  - The workbook's own CHECKS rows (73–79) must read 0 in every combination.
- **3-Year Plan:** read the cached values, since the model is computed in Excel. Then re-foot everything in the script:
  - streams sum to total revenue
  - CM = revenue − direct costs
  - GP = CM − fixed operations salary
  - EBITDA = GP − S&M − G&A
  - PBT = EBITDA + other income − finance cost − depreciation
  - PAT = PBT − tax
  - annual columns = sum of the months
  - cash: opening + inflow − outflow = closing, every month, in all three scenarios
  - the payback schedule ties to the Repayment Schedule payouts
- **Output:** `assets/outlook-data.js` (`TMC_OUTLOOK`) and `assets/plan-data.js` (`TMC_PLAN`), each stamped with its source file name, prepared date and a check log.
- **Failures:** if any check fails, the build stops and prints the failing cell. Nothing is published with a failed check.

## Page 1: FY27 Outlook (accrual P&L, Apr-26 to Mar-27)
- **Header:**
  - "Profit & loss, accrual basis · actuals Apr–Oct 26, forecast Nov 26–Mar 27".
  - The same B2B / RTD pipeline selector as the Cash flow page, defaulting to All Likelihood as the workbook is saved.
  - A plain note that pipeline is at 100% of value.
- **Headline figures (for the selected scenario):** FY revenue, contribution margin %, gross margin %, EBITDA, PAT. Show YTD actual and the Nov–Mar forecast under each.
- **Chart 1:** monthly revenue as stacked bars. The forecast months are split into confirmed B2B, B2B pipeline, CCT videos project, RTD confirmed and RTD pipeline. Actual months are marked and the forecast months hatched.
- **Chart 2:** monthly EBITDA as diverging bars around zero, with an EBITDA margin readout on hover. One axis only.
- **Scenario ladder:** FY revenue / EBITDA / PAT for the 4 B2B levels × the 4 RTD levels, as a small 4×4 heat-table. Clicking a cell sets the scenario.
- **Full P&L table:**
  - the workbook's line items and subtotals, with % rows
  - month columns, FY, YTD actual and forecast
  - sticky first column, horizontal scroll on phones
  - Actual and Forecast column tags
- **Method and open points:** a collapsible list taken from `RF Notes`, so the CEO sees the assumptions and the 10 open points.

## Page 2: 3-Year Plan (investor view, FY27 to FY30)
**Story order**
1. **Scale:** revenue grows from ₹2.01 Cr (FY27) to ₹8.30 Cr (FY30). EBITDA turns positive in FY29. Headline figures: revenue FY30, EBITDA margin FY30, PAT FY30, CAGR, peak funding need.
2. **Revenue mix:** stacked bars by stream (RTD placement, B2B training, POS product, Doctors training, RTD training) per FY, with a toggle to monthly. Hover shows the stream value and its share.
3. **Profitability:**
   - revenue vs EBITDA vs PAT per FY, using bars plus a separate margin chart (never a dual axis)
   - contribution / gross / EBITDA / PAT margins as small multiples
4. **Cash and funding:**
   - monthly closing cash for the base case, RTD at 75% and RTD at 50%, after investor paybacks, with a zero line
   - minimum cash and when it happens
   - additional funding each scenario needs, by FY
5. **Investor capital and returns:**
   - each tranche with amount, drawdown, due date, interest rate and payout
   - the payback schedule by month (Jun-28 onwards) including delay interest
   - total invested ₹1.50 Cr against total paid back
6. **Cost base:** S&M and G&A by line per FY, salaries, escalation assumptions, and the marketing budget split by stream with revenue per ₹1 of marketing.
7. **Key assumptions:**
   - FX rates
   - RTD fee per nurse (€2,000 FY27, €4,000 from FY28)
   - collection lags
   - B2B delivery cost at 40%
   - doctors' course fee and enrolments
   - POS conversion and churn
   - tax rate
8. **Full P&L and cash flow tables:** FY view with a toggle to monthly, using the same table pattern as Page 1.

**Interaction:** a scenario selector for cash (Base / RTD 75% / RTD 50%), an FY or monthly toggle, hover tooltips on every mark, and a table view next to every chart.

## Design (use the installed design skills)
- **Look:** extend the existing Passport build (Fraunces headings, Geist figures, the same tokens and charts.js). No new visual world.
- **Charts (dataviz):**
  - thin marks, 2px lines, 4px rounded data ends
  - fixed scenario colours that match the Trends page
  - a legend for 2 or more series
  - direct labels used sparingly
  - hover layer on every chart
  - one axis per chart
  - negatives in brackets and red, as on the rest of the dashboard
- **Layout:** works at 390px with no horizontal page scroll, light and dark themes, visible focus states and keyboard-reachable controls.
- **Words:** plain English, no jargon without a one-line explanation (for example "accrual: revenue is spread over the months a course runs").

## Accuracy checks before showing the user
- [ ] The build script's checks all pass, with the check log printed.
- [ ] A node tie-out of the dashboard's computed headline figures against the workbook cells, for every scenario.
- [ ] The browser shows no console errors, no NaN or undefined, and no horizontal overflow at 1366 and 390 wide, in both themes.
- [ ] Screenshots read by eye.
- [ ] Differences between the two workbooks are reported to the user, not hidden. For example, FY27 revenue is ₹2.19 Cr in the Integrated file but ₹2.01 Cr in the 3-year model, and the 3-year model carries investor interest that the MIS has not booked.
- [ ] Nothing is pushed live until the user has seen the preview and said so.
