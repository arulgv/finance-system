# Financial Control System (Arul)

This folder is your monthly money operating system.
Use it every day for 10 minutes.

## Files
- monthly_budget.csv: Month-level plan vs actual
- debt_tracker.csv: All loans and due-risk tracking
- daily_expense_log.csv: Every spend entry
- contingency_plan.md: Steps if cash or job shock happens
- weekly_execution_plan.md: Exact weekly and trip spending caps
- dashboard/: Browser dashboard to visualize the budget

## Weekly routine (Sunday, 20 minutes)
1. Update all daily spends for the week.
2. Sum category totals in monthly_budget.csv.
3. Check debt_tracker.csv due dates for next 14 days.
4. If projected month-end surplus < 0, cut variable spends immediately.

## Non-negotiable rules
1. No new loans or BNPL.
2. No EMI miss.
3. Alcohol and smoking only from fixed cash envelope.
4. Emergency savings account cannot be used unless real emergency.

## First milestones
- Milestone 1: Reach emergency fund of 25,000.
- Milestone 2: Keep 3 straight months with no EMI delay.
- Milestone 3: Reach monthly surplus >= 10,000.

## Dashboard
1. Preferred: host the finance-system folder on your Linux server and open dashboard/index.html.
2. The dashboard reads ../monthly_budget.csv directly and computes KPIs in browser.
3. If browser blocks local file access, use Upload CSV in the dashboard.
4. Expense tracking is mobile-first and saved in local browser storage.
5. Spending Insights includes range filters (7/10/30/60 days, this month, last month, custom), top category/city, category breakdown, and daily trend.
6. Category Budgets lets you set monthly limits and shows GOOD, NEAR LIMIT, or OVER LIMIT for current month spending.
7. Optional local server commands:
   - Python: `python3 -m http.server 8080`
   - Node: `npx serve .`
