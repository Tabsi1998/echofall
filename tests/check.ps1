$ErrorActionPreference='Stop'
# PW_PATH auf Playwright setzen, falls es nicht im Projekt installiert ist
$p=Start-Process -FilePath node -ArgumentList 'dist/server.cjs 127.0.0.1 32171' -WindowStyle Hidden -PassThru
try {
 Start-Sleep -Seconds 2
 if($p.HasExited){throw "Server failed"}
 node tests/network.mjs
 if($LASTEXITCODE){throw 'Network checks failed'}
 node tests/smoke.cjs
 if($LASTEXITCODE){throw 'Browser checks failed'}
}finally{if(!$p.HasExited){$p.Kill()}}
