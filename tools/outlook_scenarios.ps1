# Recalculates the Integrated P&L Summary for every B2B x RTD pipeline combination.
# Works on a COPY of the workbook (never the original) and writes the values as JSON.
param([Parameter(Mandatory=$true)]$path, [Parameter(Mandatory=$true)]$out)
$xl = New-Object -ComObject Excel.Application; $xl.Visible = $false; $xl.DisplayAlerts = $false
$wb = $null
try {
  $wb = $xl.Workbooks.Open($path, 0, $false)
  $cf = $wb.Worksheets.Item('Cashflow'); $pl = $wb.Worksheets.Item('P&L Summary')
  $last = $pl.UsedRange.Row + $pl.UsedRange.Rows.Count - 1
  function grab { $v = $pl.Range("A1:S$last").Value2; $rows = @(); for ($r = 1; $r -le $last; $r++) { $row = @(); for ($c = 1; $c -le 19; $c++) { $row += , $v[$r, $c] }; $rows += , $row }; return , $rows }
  # option lists come from the data validation on Cashflow!B1 and B2
  $l1 = $cf.Range('B1').Validation.Formula1; $l2 = $cf.Range('B2').Validation.Formula1
  $o1 = @($cf.Range($l1).Cells | % { $_.Value2 }); $o2 = @($cf.Range($l2).Cells | % { $_.Value2 })
  $res = [ordered]@{ lists = @($l1, $l2); optsB2B = $o1; optsRTD = $o2; savedB1 = $cf.Range('B1').Value2; savedB2 = $cf.Range('B2').Value2; lastRow = $last }
  $res['cached'] = grab
  $xl.CalculateFullRebuild(); $res['recalc'] = grab
  $combos = @()
  for ($b = 0; $b -lt $o1.Count; $b++) { for ($r = 0; $r -lt $o2.Count; $r++) {
    $cf.Range('B1').Value2 = $o1[$b]; $cf.Range('B2').Value2 = $o2[$r]; $xl.Calculate()
    $combos += , ([ordered]@{ b = $b; r = $r; rows = (grab) })
  } }
  $res['combos'] = $combos
  $res | ConvertTo-Json -Depth 6 -Compress | Out-File -Encoding utf8 $out
} finally { if ($wb) { $wb.Close($false) }; $xl.Quit(); [Runtime.InteropServices.Marshal]::ReleaseComObject($xl) | Out-Null }
