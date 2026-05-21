$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$budgetPath = Join-Path $root 'monthly_budget.csv'
$dailyPath = Join-Path $root 'daily_expense_log.csv'
$summaryPath = Join-Path $root 'monthly_summary.csv'

if (-not (Test-Path $budgetPath)) {
    throw "monthly_budget.csv not found at $budgetPath"
}

$budgetRows = Import-Csv -Path $budgetPath
$dailyRows = @()
if (Test-Path $dailyPath) {
    $dailyRows = Import-Csv -Path $dailyPath
}

$summaryRows = foreach ($row in $budgetRows) {
    $month = [string]$row.month
    $income = [double]$row.total_income
    $expense = [double]$row.total_expense
    $surplus = [double]$row.surplus
    $savingsRate = if ($income -gt 0) { [math]::Round(($surplus / $income) * 100, 2) } else { 0 }

    $monthSpend = ($dailyRows |
        Where-Object { $_.date -match '^\d{4}-\d{2}' -and $_.date.Substring(0,7) -eq $month } |
        Measure-Object -Property amount -Sum).Sum

    if (-not $monthSpend) { $monthSpend = 0 }

    [pscustomobject]@{
        month = $month
        total_income = [int]$income
        total_expense = [int]$expense
        planned_surplus = [int]$surplus
        savings_rate_percent = $savingsRate
        daily_logged_spend = [math]::Round([double]$monthSpend, 2)
        emi_load_percent = [math]::Round((([double]$row.hdfc_emi + [double]$row.ac_emi + [double]$row.car_emi + [double]$row.gold_emi) / $income) * 100, 2)
        risk_flag = if ($surplus -lt 0) { 'HIGH' } elseif ($surplus -lt 10000) { 'MEDIUM' } else { 'CONTROLLED' }
    }
}

$summaryRows | Export-Csv -Path $summaryPath -NoTypeInformation
Write-Host "monthly_summary.csv updated at $summaryPath"
