# Recalculates the 3-year projections workbook for every B2B x RTD pipeline combination.
# Called by build_plan_data.py on a temp COPY of the workbook; the source file is never touched.
#   -src      the temp copy
#   -outdir   where to write combo_<b>_<r>.xlsx (values as Excel calculates them) and saved.xlsx
#   -repairs  optional "Sheet!Cell=Formula" items joined with ';;' (only what the user approved)
param([string]$src, [string]$outdir, [string]$repairs = '')
$ErrorActionPreference = 'Stop'
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false; $xl.ScreenUpdating = $false
$wb = $null
try {
  $wb = $xl.Workbooks.Open($src)
  $pl = $wb.Worksheets.Item('P&L')
  $sp = $wb.Worksheets.Item('Scenario Pipeline')
  $applied = @()
  if ($repairs) {
    foreach ($item in ($repairs -split ';;')) {
      if (-not $item) { continue }
      $m = [regex]::Match($item, '^(.+)!([A-Z]+[0-9]+)=(=.*)$')
      if (-not $m.Success) { throw "bad repair item: $item" }
      $ws = $wb.Worksheets.Item($m.Groups[1].Value)
      $cell = $ws.Range($m.Groups[2].Value)
      $applied += [ordered]@{ sheet = $m.Groups[1].Value; cell = $m.Groups[2].Value; was = [string]$cell.Formula; now = $m.Groups[3].Value }
      $cell.Formula = $m.Groups[3].Value
    }
  }
  $opts = @(); foreach ($r in 5..8) { $opts += [string]$sp.Range("F$r").Value2 }
  $savedB = [string]$pl.Range('E1').Value2; $savedR = [string]$pl.Range('E2').Value2
  for ($b = 0; $b -lt 4; $b++) {
    for ($r = 0; $r -lt 4; $r++) {
      $pl.Range('E1').Value2 = $opts[$b]; $pl.Range('E2').Value2 = $opts[$r]
      $xl.CalculateFull()
      $wb.SaveCopyAs((Join-Path $outdir "combo_${b}_${r}.xlsx"))
    }
  }
  $pl.Range('E1').Value2 = $savedB; $pl.Range('E2').Value2 = $savedR
  $xl.CalculateFull()
  $wb.SaveCopyAs((Join-Path $outdir 'saved.xlsx'))
  [ordered]@{ opts = $opts; saved = @([array]::IndexOf($opts, $savedB), [array]::IndexOf($opts, $savedR)); repairs = $applied } | ConvertTo-Json -Depth 5 -Compress
}
finally {
  if ($wb) { $wb.Close($false) }
  $xl.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
}
