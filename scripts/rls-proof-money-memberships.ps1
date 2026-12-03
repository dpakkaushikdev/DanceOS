# Proof for 20261130090000_money_memberships_guide (written 3 Dec 2026), as real
# roles against the live database. Runs ONLY on the migrated schema.
#
# The claims under test (Rule 9 - money and RLS):
#   * a RATE PER PERSON is the owner's to set (set_payee_rate), in range, read by
#     the business's runners and the person, and by nobody else; no direct writes
#   * VENUE RENT is the venue's to set, and only on a class held in its room
#   * a membership's SCOPE is the owner's; faculty must be on the team; a pass
#     copies its scope at purchase, and spending it on a class of another style is
#     refused IN WORDS by the database
#   * the GUIDE progress is the caller's own, keyed, and closed to a stranger
#
# ASCII ONLY. Reads keys from .env.local - run from the repo root:
#   powershell -File scripts/rls-proof-money-memberships.ps1
$ErrorActionPreference = "Stop"
$PSDefaultParameterValues = @{ "Invoke-RestMethod:UserAgent" = "danceos-proof"; "Invoke-WebRequest:UserAgent" = "danceos-proof" }

$envFile = Join-Path $PSScriptRoot "..\.env.local"
$vars = @{}
Get-Content $envFile | Where-Object { $_ -match "^\s*[A-Z_]+\s*=" } | ForEach-Object {
  $name, $value = $_ -split "=", 2
  $vars[$name.Trim()] = $value.Trim()
}
$base = $vars["NEXT_PUBLIC_SUPABASE_URL"]
$anon = $vars["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
$service = $vars["SUPABASE_SERVICE_ROLE_KEY"]
if (-not $base -or -not $anon -or -not $service) { throw "Supabase keys missing from .env.local" }

$svcH = @{ apikey = $service; Authorization = "Bearer $service"; "Content-Type" = "application/json"; Prefer = "return=representation" }
$adminH = @{ apikey = $service; Authorization = "Bearer $service"; "Content-Type" = "application/json" }
$anonH = @{ apikey = $anon; "Content-Type" = "application/json" }

. (Join-Path $PSScriptRoot "proof-lib.ps1")

function Api($token) { return @{ apikey = $anon; Authorization = "Bearer $token"; "Content-Type" = "application/json"; Prefer = "return=representation" } }
function Rpc($headers, $fn, $body) {
  return Invoke-RestMethod -Method Post -Uri "$base/rest/v1/rpc/$fn" -Headers $headers -Body ($body | ConvertTo-Json -Depth 8)
}
function Get-Rows($headers, $path) {
  $res = Invoke-WebRequest -Method Get -Uri "$base/rest/v1/$path" -Headers $headers -UseBasicParsing
  if ($res.Content.Trim() -eq "[]") { return ,@() }
  return ,@(($res.Content | ConvertFrom-Json) | Where-Object { $null -ne $_ })
}
function Fails($script) {
  try { & $script | Out-Null; return "" }
  catch {
    $msg = $_.Exception.Message
    $body = $_.ErrorDetails.Message
    if (-not $body) {
      try { $stream = $_.Exception.Response.GetResponseStream(); $stream.Position = 0
        $body = (New-Object System.IO.StreamReader($stream)).ReadToEnd() } catch {}
    }
    try { if ($body) { $j = $body | ConvertFrom-Json; if ($j.message) { $msg = $j.message } } } catch {}
    return $msg
  }
}
function Check($n, $label, $ok) {
  "$n. $label $(if ($ok) {'-- OK'} else {'-- !!! FAILED !!!'})"
  if (-not $ok) { $script:pass = $false }
}
function New-EmailUser($email, $name) {
  $u = Invoke-RestMethod -Method Post -Uri "$base/auth/v1/admin/users" -Headers $adminH -Body (@{
    email = $email; password = "Proof-passw0rd!"; email_confirm = $true } | ConvertTo-Json)
  Invoke-RestMethod -Method Post -Uri "$base/rest/v1/profiles" -Headers $svcH -Body (@{
    id = $u.id; full_name = $name; role = "user"; city = "Pune"; styles = @("Hip-Hop"); created_by = $u.id; updated_by = $u.id } | ConvertTo-Json) | Out-Null
  $tok = Invoke-RestMethod -Method Post -Uri "$base/auth/v1/token?grant_type=password" -Headers $anonH -Body (@{
    email = $email; password = "Proof-passw0rd!" } | ConvertTo-Json)
  return [pscustomobject]@{ id = $u.id; email = $email; name = $name; token = $tok.access_token }
}
function New-Class($headers, $tenantId, $title, $style, $teacherId) {
  $starts = [DateTime]::UtcNow.AddHours(72)
  $c = Invoke-RestMethod -Method Post -Uri "$base/rest/v1/rpc/create_class_with_session" -Headers $headers -Body (@{
    p_business_id = $tenantId; p_title = $title; p_style = $style; p_level = "beginner"
    p_room = "Studio A"; p_price_inr = 300; p_capacity = 5; p_status = "draft"
    p_starts_at = $starts.ToString("o"); p_ends_at = $starts.AddHours(1).ToString("o") } | ConvertTo-Json)
  Publish-Class ([string]$c.id) $teacherId $headers
  $s = Get-Rows $svcH "class_sessions?class_id=eq.$([string]$c.id)&select=id"
  return [pscustomobject]@{ id = [string]$c.id; sessionId = [string]$s[0].id }
}

Assert-City "Pune"

$pass = $true
$stamp = Get-Date -Format "HHmmss"
$org = New-EmailUser "mmproof-org-$stamp@example.com" "MM Own $stamp"
$rival = New-EmailUser "mmproof-rival-$stamp@example.com" "MM Rivl $stamp"
$learner = New-EmailUser "mmproof-learner-$stamp@example.com" "MM Lrn $stamp"
$onTeam = New-EmailUser "mmproof-team-$stamp@example.com" "MM Team $stamp"

$studio = New-Studio $org.token "MM Std $stamp" "Kothrud" "Pune" @("Hip-Hop", "Kathak")
$studioId = [string]$studio.id
Subscribe-Studio $studioId
$rivalBiz = New-Studio $rival.token "MMR Std $stamp" "Baner" "Pune"
$rivalId = [string]$rivalBiz.id
Subscribe-Studio $rivalId
Invoke-RestMethod -Method Post -Uri "$base/rest/v1/business_members" -Headers $svcH -Body (@{
  business_id = $studioId; user_id = $onTeam.id; member_role = "trainer"; created_by = $org.id; updated_by = $org.id } | ConvertTo-Json) | Out-Null

try {
  # -- 1. A RATE PER PERSON IS THE OWNER'S --------------------------------------
  Rpc (Api $org.token) "set_payee_rate" @{ p_business_id = $studioId; p_user_id = $learner.id; p_rate_inr = 900 } | Out-Null
  $byTeam = Fails { Rpc (Api $onTeam.token) "set_payee_rate" @{ p_business_id = $studioId; p_user_id = $learner.id; p_rate_inr = 1 } }
  $byRival = Fails { Rpc (Api $rival.token) "set_payee_rate" @{ p_business_id = $studioId; p_user_id = $learner.id; p_rate_inr = 1 } }
  $tooMuch = Fails { Rpc (Api $org.token) "set_payee_rate" @{ p_business_id = $studioId; p_user_id = $learner.id; p_rate_inr = 200000 } }
  $byAnon = Fails { Rpc $anonH "set_payee_rate" @{ p_business_id = $studioId; p_user_id = $learner.id; p_rate_inr = 1 } }
  $row = Get-Rows $svcH "business_payee_rates?business_id=eq.$studioId&user_id=eq.$($learner.id)&deleted_at=is.null&select=rate_inr"
  Check 1 "The owner sets Rs 900 ($($row[0].rate_inr)); a trainer ('$byTeam'), a rival ('$byRival'), an out-of-range rate ('$tooMuch') and a stranger are refused" (
    ($row.Count -eq 1) -and ([int]$row[0].rate_inr -eq 900) -and ($byTeam -match "only the owner") -and ($byRival -match "only the owner") -and
    ($tooMuch -match "between") -and ($byAnon -ne ""))

  # -- 2. WHO READS A RATE --------------------------------------------------------
  $ownRead = Get-Rows (Api $learner.token) "business_payee_rates?business_id=eq.$studioId&select=rate_inr"
  $ownerRead = Get-Rows (Api $org.token) "business_payee_rates?business_id=eq.$studioId&select=rate_inr"
  $rivalRead = Get-Rows (Api $rival.token) "business_payee_rates?business_id=eq.$studioId&select=rate_inr"
  $forged = Fails { Invoke-RestMethod -Method Post -Uri "$base/rest/v1/business_payee_rates" -Headers (Api $org.token) -Body (@{
    business_id = $studioId; user_id = $onTeam.id; rate_inr = 5 } | ConvertTo-Json) }
  Check 2 "The person reads their rate ($($ownRead.Count)), the owner reads it ($($ownerRead.Count)), a rival reads nothing ($($rivalRead.Count)); a direct insert is refused" (
    ($ownRead.Count -eq 1) -and ($ownerRead.Count -eq 1) -and ($rivalRead.Count -eq 0) -and ($forged -ne ""))

  # -- 3. VENUE RENT ONLY ON A CLASS HELD IN A STUDIO'S ROOM ----------------------
  $hip = New-Class (Api $org.token) $studioId "MMProof Hip $stamp" "Hip-Hop" $learner.id
  $noVenue = Fails { Rpc (Api $org.token) "set_venue_rent" @{ p_class_id = $hip.id; p_rent_inr = 400 } }
  $rentAnon = Fails { Rpc $anonH "set_venue_rent" @{ p_class_id = $hip.id; p_rent_inr = 400 } }
  Check 3 "Rent on a studio's own class is refused ('$noVenue'), and a stranger cannot call it" (
    ($noVenue -match "not held in a studio") -and ($rentAnon -ne ""))

  # -- 4. A MEMBERSHIP'S SCOPE IS THE OWNER'S, FACULTY FROM THE TEAM -------------
  $m = Rpc (Api $org.token) "save_membership" @{ p_membership_id = $null; p_business_id = $studioId
    p_name = "MM Kathak $stamp"; p_unit = "hours"; p_units = 4; p_price_inr = 0; p_total_count = 5; p_status = "live" }
  $mId = [string]$m.id
  $scopeRival = Fails { Rpc (Api $rival.token) "set_membership_scope" @{ p_membership_id = $mId; p_styles = @("Kathak"); p_faculty_ids = @() } }
  $offTeam = Fails { Rpc (Api $org.token) "set_membership_scope" @{ p_membership_id = $mId; p_styles = @("Kathak"); p_faculty_ids = @($rival.id) } }
  Rpc (Api $org.token) "set_membership_scope" @{ p_membership_id = $mId; p_styles = @("Kathak"); p_faculty_ids = @() } | Out-Null
  $mRow = (Get-Rows $svcH "memberships?id=eq.$mId&select=styles")[0]
  Check 4 "A rival cannot scope it ('$scopeRival'); faculty off the team is refused ('$offTeam'); the owner scopes it to $($mRow.styles -join ',')" (
    ($scopeRival -match "only the owner") -and ($offTeam -match "on this studio") -and (@($mRow.styles) -contains "Kathak"))

  # -- 5. THE PASS COPIES ITS SCOPE, AND A HIP-HOP CLASS REFUSES IT ---------------
  $p = Rpc (Api $learner.token) "buy_membership" @{ p_membership_id = $mId }
  $pRow = (Get-Rows $svcH "membership_passes?id=eq.$([string]$p.id)&select=styles,units_used")[0]
  $spend = Fails { Rpc (Api $learner.token) "book_with_membership" @{ p_session_id = $hip.sessionId; p_pass_id = [string]$p.id } }
  $after = (Get-Rows $svcH "membership_passes?id=eq.$([string]$p.id)&select=units_used")[0]
  Check 5 "The pass carries the scope ($(@($pRow.styles) -join ',')); spending it on Hip-Hop is refused ('$spend') and nothing was spent ($($after.units_used))" (
    (@($pRow.styles) -contains "Kathak") -and ($spend -match "covers") -and ([decimal]$after.units_used -eq 0))

  # -- 6. THE GUIDE IS THE CALLER'S OWN ------------------------------------------
  Rpc (Api $learner.token) "set_my_guide" @{ p_key = "pulse"; p_value = "seen" } | Out-Null
  $g1 = (Get-Rows $svcH "profiles?id=eq.$($learner.id)&select=guide")[0].guide
  $badKey = Fails { Rpc (Api $learner.token) "set_my_guide" @{ p_key = "Bad Key!"; p_value = "seen" } }
  $gAnon = Fails { Rpc $anonH "set_my_guide" @{ p_key = "pulse"; p_value = "seen" } }
  Rpc (Api $learner.token) "set_my_guide" @{ p_key = "pulse"; p_value = $null } | Out-Null
  $g2 = (Get-Rows $svcH "profiles?id=eq.$($learner.id)&select=guide")[0].guide
  $other = (Get-Rows $svcH "profiles?id=eq.$($org.id)&select=guide")[0].guide
  Check 6 "set_my_guide writes the caller's own row ($($g1.pulse)), refuses a bad key ('$badKey') and a stranger; null removes it; nobody else's row moved" (
    ($g1.pulse -eq "seen") -and ($badKey -match "not a guide key") -and ($gAnon -ne "") -and ($null -eq $g2.pulse) -and ($null -eq $other.pulse))

  if ($pass) { "ALL MONEY / MEMBERSHIP / GUIDE CHECKS PASSED" } else { "-- FAIL: see above" }
}
finally {
  foreach ($id in @($studioId, $rivalId)) {
    if ($id) { try { Invoke-RestMethod -Method Delete -Uri "$base/rest/v1/businesses?id=eq.$id" -Headers $svcH | Out-Null } catch { "cleanup: business $id NOT deleted - $($_.Exception.Message)" } }
  }
  foreach ($u in @($org, $rival, $learner, $onTeam)) {
    if ($u) { try { Invoke-RestMethod -Method Delete -Uri "$base/auth/v1/admin/users/$($u.id)" -Headers $adminH | Out-Null } catch { "cleanup: user $($u.email) NOT deleted - $($_.Exception.Message)" } }
  }
}
if (-not $pass) { exit 1 }
