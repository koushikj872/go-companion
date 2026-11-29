$path = 'D:\pokemon\src\app\pokedex\[id]\page.tsx'
$content = Get-Content -LiteralPath $path -Raw
$old = '{lvl.cpBoostAdditionalLevel && <div className="flex justify-between">`n                              <div className="flex justify-between">`n                                <span>CP Boost:</span>`n                                <span className="text-yellow-400">+{lvl.cpBoostAdditionalLevel} Levels</span>`n                        </div>`n                      )}'
$new = '{lvl.cpBoostAdditionalLevel && <div className="flex justify-between">`n                              <span>CP Boost:</span>`n                              <span className="text-yellow-400">+{lvl.cpBoostAdditionalLevel} Levels</span>`n                            </div>}'
$content = $content -replace [regex]::Escape($old), $new
Set-Content -LiteralPath $path -Value $content
Write-Host 'Done'