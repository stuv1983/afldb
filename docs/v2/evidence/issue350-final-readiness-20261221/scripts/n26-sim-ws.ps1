# AFLDB-ISSUE-350, 21 Dec 2026: Node 26 workstation-runner simulation, WORKSTATION side (Windows PowerShell 5.1). SIMULATION ONLY.
# Runs the REAL runner (tools/v2/gap029-stage.ts at R) under the workstation's node 26 from the PREPARED runner checkout
# D:\tmp\i350-20261223\runner\cand (read only: git status checked before and after), exactly as the 23 Dec runbook does, but with
# a SIMULATION profile whose SSH_HOST is "dev" (streamanator), plus GAP029_PROD_HOST=dev as a second guard. No step contacts production:
# the only steps that load the production profile use a recorder (Git's echo.exe) as ssh/scp AND a non-existent host alias.
#   powershell -ExecutionPolicy Bypass -File n26-sim-ws.ps1 <phase>
#   phases: env localneg pack prepare neg-pre approve apply-early apply post mismatch commands
param([Parameter(Mandatory = $true)][string]$Phase)
$ErrorActionPreference = 'Stop'
$R = '7d92042fd11010eaa20966e2f49ae7a93e286568'
$RUNNER = 'D:\tmp\i350-20261223\runner\cand'                 # prepared: read only
$TAR = 'D:\tmp\i350-20261223\pack-7d92042f\cand.tar.gz'       # prepared: read only (the exact bytes for 23 Dec)
$TAR_SHA = '176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc'
$L = 'D:\tmp\i350-n26sim-20261221'
$SIM = '/mnt/ssd/afldb-i350-n26sim-20261221/sim'
$LOG = Join-Path $L "logs\ws-$Phase.log"
$RECORDER = 'C:\Program Files\Git\usr\bin\echo.exe'
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Say([string]$m) { $line = "$((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')) $m"; Write-Host $line; [IO.File]::AppendAllText($LOG, "$line`n", $utf8) }
function SimEnv {
  $env:GAP029_PROFILE = Join-Path $L 'profile.sim.env'
  $env:GAP029_RESTORE_PROFILE = "$SIM/profile.sim.env"
  $env:GAP029_REMOTE_ENV = "GAP029_PROFILE=$SIM/profile.sim.env"
  $env:GAP029_PROD_HOST = 'dev'
  $env:GAP029_SSH_GAP_MS = '10000'
  Remove-Item Env:GAP029_SSH, Env:GAP029_SCP -ErrorAction SilentlyContinue
}
function NoContactEnv {  # production profile, but nothing can leave the machine
  Remove-Item Env:GAP029_PROFILE, Env:GAP029_RESTORE_PROFILE, Env:GAP029_REMOTE_ENV -ErrorAction SilentlyContinue
  $env:GAP029_SSH = $RECORDER; $env:GAP029_SCP = $RECORDER
  $env:GAP029_PROD_HOST = 'afldb-NOCONTACT-recorder'
  $env:GAP029_SSH_GAP_MS = '0'
}
function Runner([string]$label, [string]$argline) {
  Say "[$label] node --import tsx tools/v2/gap029-stage.ts $argline"
  Push-Location $RUNNER
  try { $out = cmd /c "node --import tsx tools\v2\gap029-stage.ts $argline 2>&1"; $code = $LASTEXITCODE } finally { Pop-Location }
  $text = ($out | ForEach-Object { "$_" }) -join "`n"
  $text = $text -replace 'postgres(ql)?://[^\s"]+', '<dsn>'
  Write-Host $text; [IO.File]::AppendAllText($LOG, "$text`n", $utf8)
  Say "[$label] exit=$code"
  return $code
}
function RunDir { (Get-ChildItem -Directory (Join-Path $L 'runs') -Filter 'I350-*' | Select-Object -First 1).FullName }
function PlanField([string]$expr) { Push-Location $RUNNER; try { node -e "const p=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')); process.stdout.write(String($expr))" (Join-Path (RunDir) 'plan.json') } finally { Pop-Location } }
function RunnerClean { Push-Location $RUNNER; try { "runner checkout HEAD=$(git rev-parse HEAD) status_lines=$((git status --porcelain | Measure-Object -Line).Lines)" } finally { Pop-Location } }

Say "phase $Phase; node $(node -v); $(RunnerClean)"
switch ($Phase) {
  'env' {
    Push-Location $RUNNER
    try {
      Say "node $(node -v) at $((Get-Command node).Source); npm-free: runner uses node built-ins + tsx $(node -p "require('./node_modules/tsx/package.json').version")"
      $o = node --import tsx -e "import('./tools/v2/gap029-ops.ts').then(async (o)=>{const l=await import('./tools/v2/gap029-ops-lib.ts'); const {profile,sha256}=o.loadProfile('tools/v2/gap029-ops/profile.production.env'); console.log('production profile', profile.PROFILE_NAME, profile.EVIDENCE_CLASS, 'sha256', sha256, 'SSH_HOST', profile.SSH_HOST, 'OPS_ROOT', profile.OPS_ROOT, 'BACKUP_ROOT', profile.BACKUP_ROOT, 'ledger', profile.EXPECT_LEDGER_ROWS, profile.EXPECT_LEDGER_LAST); const s=o.loadProfile(process.argv[1]); console.log('simulation profile', s.profile.PROFILE_NAME, s.profile.EVIDENCE_CLASS, 'sha256', s.sha256, 'SSH_HOST', s.profile.SSH_HOST); console.log('stages', Object.keys(l.STAGES).join(','), 'isStage(I350)', l.isStage('I350'));})" (Join-Path $L 'profile.sim.env') 2>&1
      $o | ForEach-Object { Say "  $_" }
    } finally { Pop-Location }
  }
  'localneg' {
    SimEnv
    Runner 'L1 wrong --tar-sha256 (expect local refusal, no connection)' "prepare --stage I350 --rev $R --tar $TAR --tar-sha256 $('0' * 64) --private-root $L\runs-L1 --restore-workspace $SIM/rw --restore-host dev" | Out-Null
    Runner 'L1b unknown stage (expect refusal)' "prepare --stage I999 --rev $R --tar $TAR --tar-sha256 $TAR_SHA --private-root $L\runs-L1 --restore-workspace $SIM/rw" | Out-Null
    # L2: SSH command construction with the PRODUCTION profile; the recorder prints argv and exits 0; nothing leaves the machine
    NoContactEnv
    $dummy = Join-Path $L 'recorder-dummy.tar.gz'; if (-not (Test-Path $dummy)) { [IO.File]::WriteAllText($dummy, 'recorder dummy, not a tarball', $utf8) }
    $dsha = (Get-FileHash -Algorithm SHA256 $dummy).Hash.ToLower()
    Runner 'L2 production profile, recorder ssh/scp (expect the exact production command lines, then refusal: capture output has no RUN)' "prepare --stage I350 --rev $R --tar $dummy --tar-sha256 $dsha --private-root $L\runs-L2 --restore-workspace /mnt/ssd/afldb-i350-20261223/rw --restore-host dev" | Out-Null
  }
  'pack' {
    Runner 'K1 pack R under node 26 into a fresh folder (the prepared tarball is NOT replaced)' "pack --rev $R --out-dir $L\pack" | Out-Null
    $new = Join-Path $L 'pack\pack-7d92042f\cand'
    Say "fresh pack: HEAD=$(git -C $new rev-parse HEAD) tree=$(git -C $new rev-parse 'HEAD^{tree}') status_lines=$((git -C $new status --porcelain | Measure-Object -Line).Lines)"
    Say "prepared runner checkout tree=$(git -C $RUNNER rev-parse 'HEAD^{tree}')"
    Say "prepared tarball sha256 $((Get-FileHash -Algorithm SHA256 $TAR).Hash.ToLower()) (expect $TAR_SHA)"
  }
  'prepare' {
    SimEnv
    Runner 'P prepare (real runner, real Windows OpenSSH, the PREPARED tarball, sim host as production and restore host)' "prepare --stage I350 --rev $R --tar $TAR --tar-sha256 $TAR_SHA --private-root $L\runs --restore-workspace $SIM/rw --restore-host dev" | Out-Null
    $d = RunDir; if ($d) { Say "run dir $d"; Get-ChildItem -Recurse $d | ForEach-Object { Say "  $($_.FullName.Substring($d.Length)) $($_.Length)" } }
  }
  'neg-pre' {
    SimEnv; $d = RunDir; $dig = PlanField 'p.digest'; $cap = PlanField 'p.backup.capturedAt'
    Say "run $d digest $dig backup.capturedAt $cap"
    Runner 'N1 apply with no approval (expect STOP before mutation)' "apply --run-dir $d" | Out-Null
    Runner 'N2 approval with a wrong digest (expect refusal)' "approve --run-dir $d --digest $('0' * 64) --expires $((Get-Date).ToUniversalTime().AddMinutes(90).ToString('yyyy-MM-ddTHH:mm:ssZ'))" | Out-Null
    Runner 'N3 approval 4 days out (expect refusal: outlives plan and backup)' "approve --run-dir $d --digest $dig --expires $((Get-Date).ToUniversalTime().AddDays(4).ToString('yyyy-MM-ddTHH:mm:ssZ'))" | Out-Null
    $n4 = ([DateTime]::Parse($cap).ToUniversalTime().AddMinutes(1430)).ToString('yyyy-MM-ddTHH:mm:ssZ')
    Runner 'N4 expiry past capture + 23 h 40 min, inside the plan 24 h (expect refusal)' "approve --run-dir $d --digest $dig --expires $n4" | Out-Null
    Runner 'N7 state after the refusals (expect BASELINE)' "state --run-dir $d" | Out-Null
  }
  'approve' {
    SimEnv; $d = RunDir; $dig = PlanField 'p.digest'
    $now = (Get-Date).ToUniversalTime()
    $nb = $now.AddMinutes(6).ToString('yyyy-MM-ddTHH:mm:00Z'); $ex = $now.AddMinutes(90).ToString('yyyy-MM-ddTHH:mm:00Z')
    [IO.File]::WriteAllText((Join-Path $L 'not-before.txt'), $nb, $utf8)
    Runner "A approve with a FUTURE --not-before $nb (the 23 Dec 11:00 pattern), expires $ex" "approve --run-dir $d --digest $dig --expires $ex --not-before $nb" | Out-Null
  }
  'apply-early' {
    SimEnv; $d = RunDir
    Runner 'E apply BEFORE the approval window opens (expect wrapper STOP before the apply lock; nothing written; same run re-runnable)' "apply --run-dir $d" | Out-Null
    Runner 'E2 state (expect BASELINE)' "state --run-dir $d" | Out-Null
  }
  'apply' {
    SimEnv; $d = RunDir
    Runner 'X apply inside the window (expect COMMITTED_VERIFIED, detached)' "apply --run-dir $d" | Out-Null
    Runner 'X2 report' "report --run-dir $d" | Out-Null
    Runner 'X3 state' "state --run-dir $d" | Out-Null
    Runner 'X4 accept' "accept --run-dir $d" | Out-Null
  }
  'post' {
    SimEnv; $d = RunDir
    Runner 'Q1 second apply of the accepted stage (expect refusal)' "apply --run-dir $d" | Out-Null
    Runner 'Q2 state after (planned result present)' "state --run-dir $d" | Out-Null
  }
  'mismatch' {
    NoContactEnv; $d = RunDir
    Runner 'M1 state with the PRODUCTION profile on a SIMULATION run (expect refusal before any connection; recorder would show one)' "state --run-dir $d" | Out-Null
    Runner 'M2 approve with the PRODUCTION profile on a SIMULATION run (expect refusal; the recorder shows whether an upload was attempted)' "approve --run-dir $d --digest $(PlanField 'p.digest') --expires $((Get-Date).ToUniversalTime().AddMinutes(60).ToString('yyyy-MM-ddTHH:mm:ssZ'))" | Out-Null
  }
  'commands' { SimEnv; Runner 'C commands (copy-ready owner commands)' "commands --stage I350 --run-dir $(RunDir)" | Out-Null }
  default { throw "unknown phase $Phase" }
}
Say "end $Phase; $(RunnerClean)"
