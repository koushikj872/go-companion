$path = 'D:\pokemon\src\app\pokedex\[id]\page.tsx'
$content = Get-Content -LiteralPath $path
# Replace lines 323-328 (1-indexed)
# Line 323 (index 322): {lvl.cpBoostAdditionalLevel && <div className="flex justify-between">
# Line 324 (index 323): <div className="flex justify-between">  (remove this nested div)
# Line 325 (index 324): <span>CP Boost:</span>
# Line 326 (index 325): <span className="text-yellow-400">+{lvl.cpBoostAdditionalLevel} Levels</span>
# Line 327 (index 326): </div>
# Line 328 (index 327): )}
$lines = $content
$lines[322] = '                            {lvl.cpBoostAdditionalLevel && <div className="flex justify-between">'
$lines[323] = '                              <span>CP Boost:</span>'
$lines[324] = '                              <span className="text-yellow-400">+{lvl.cpBoostAdditionalLevel} Levels</span>'
$lines[325] = '                            </div>}'
# Remove lines 326-328 (indices 325-327)
$lines = $lines[0..325] + $lines[326..$lines.Length]
Set-Content -LiteralPath $path -Value $lines
Write-Host 'Done'