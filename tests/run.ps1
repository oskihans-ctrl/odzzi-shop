# Runs the whole suite and prints a one-line summary. Needs the static server on :8080.
Set-Location $PSScriptRoot
if (-not (Test-Path node_modules)) { npm install | Out-Null; npx playwright install chromium | Out-Null }
npx playwright test @args
$code = $LASTEXITCODE
if (Test-Path results.json) {
  $r = Get-Content results.json -Raw -Encoding UTF8 | ConvertFrom-Json
  $c = @{}
  function Walk($s) {
    foreach ($sp in $s.specs) { foreach ($t in $sp.tests) {
      $k = $t.projectName; if (-not $c[$k]) { $c[$k] = @{ passed = 0; failed = 0; skipped = 0 } }
      switch ($t.status) { 'expected' { $c[$k].passed++ } 'skipped' { $c[$k].skipped++ } default { $c[$k].failed++ } }
    } }
    foreach ($x in $s.suites) { Walk $x }
  }
  foreach ($s in $r.suites) { Walk $s }
  $line = ($c.Keys | Sort-Object | ForEach-Object { "$_ : $($c[$_].passed) passed, $($c[$_].failed) failed, $($c[$_].skipped) skipped" }) -join ' | '
  Write-Host "SUMMARY: $line"
}
exit $code
