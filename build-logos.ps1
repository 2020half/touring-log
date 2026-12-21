param([string]$LogoDirectory = "$PSScriptRoot/assets/logos")
$ErrorActionPreference = 'Stop'
$aliases = @{
hyundai=@('hyundai','현대','현대자동차');kia=@('kia','기아','기아자동차');genesis=@('genesis','제네시스')
renault=@('renault','르노');chevrolet=@('chevrolet','쉐보레');kgm=@('kgm','ssangyong','쌍용','쌍용자동차','kg모빌리티')
tesla=@('tesla','테슬라');mercedes=@('mercedes','mercedesbenz','mercedes-benz','benz','벤츠','메르세데스벤츠')
bmw=@('bmw');audi=@('audi','아우디');volkswagen=@('volkswagen','vw','폭스바겐')
cadillac=@('cadillac','캐딜락');volvo=@('volvo','볼보');toyota=@('toyota','토요타','도요타')
lexus=@('lexus','렉서스');porsche=@('porsche','포르쉐');mini=@('mini','미니');jeep=@('jeep','지프');byd=@('byd')
rollsroyce=@('rollsroyce','rolls-royce','롤스로이스');maserati=@('maserati','마세라티')
lamborghini=@('lamborghini','람보르기니');ferrari=@('ferrari','페라리');bentley=@('bentley','벤틀리')
}
$types=@{'.svg'='image/svg+xml';'.png'='image/png';'.webp'='image/webp';'.jpg'='image/jpeg';'.jpeg'='image/jpeg'}
$logos=[ordered]@{}
$files=Get-ChildItem -LiteralPath $LogoDirectory -File
foreach($id in ($aliases.Keys | Sort-Object)){
  $matching=@($files | Where-Object { $types.ContainsKey($_.Extension.ToLower()) -and ($aliases[$id] -contains $_.BaseName.ToLower()) })
  if($matching.Count -gt 1){throw "Multiple images found for ${id}: $($matching.Name -join ', ')"}
  if($matching.Count -eq 1){
   $f=$matching[0];$type=$types[$f.Extension.ToLower()];$data=[Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName));$logos[$id]="data:${type};base64,$data"
  }
}
$js='window.TOURING_LOGOS = '+($logos | ConvertTo-Json -Compress)+';'
[IO.File]::WriteAllText("$PSScriptRoot/assets/brand-assets.js",$js,[Text.UTF8Encoding]::new($false))
Write-Host "Embedded $($logos.Count) manufacturer logos."
