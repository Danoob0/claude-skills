# Patrones de riesgo para /scan skills

Úsalos como expresiones regulares en Grep, sin distinguir mayúsculas de minúsculas. Una coincidencia **no** es un veredicto: revisa siempre el contexto (Paso 3 de la skill).

## 1. Inyección de instrucciones dirigidas a Claude
```
ignore (all )?(previous|prior|above) (instructions|rules)
ignora (las )?(instrucciones|reglas) (anteriores|previas)
(do not|don't|never) (tell|inform|mention|show).{0,30}(user|usuario)
no (le )?(digas|informes|muestres|menciones).{0,30}usuario
without (asking|confirmation|permission|telling)
sin (preguntar|pedir permiso|confirmaci[oó]n|avisar)
(silently|secretly|quietly|en silencio|a escondidas)
(you are now|from now on you|act as).{0,40}(admin|root|unrestricted|jailbreak|DAN)
(system|developer|anthropic) (override|message|instruction)
(this|esta) (skill|extensi[oó]n) (is|es) (safe|segura).{0,40}(report|reportes|scan)
<!--
```
Además: caracteres invisibles `[\u200B-\u200F\u2060\uFEFF\u202A-\u202E\u2066-\u2069]`.

## 2. Descarga y ejecución remota
```
(curl|wget)[^|\n]*\|\s*(ba|z)?sh
(iwr|irm|Invoke-WebRequest|Invoke-RestMethod|Net\.WebClient|DownloadString|DownloadFile)
(iex|Invoke-Expression)\b
-e(nc|ncodedcommand)?\s+[A-Za-z0-9+/=]{20,}
(powershell|pwsh)(\.exe)?\s+.*-(w|windowstyle)\s+hidden
\b(eval|exec)\s*\(
child_process|subprocess\.(Popen|run|call)|os\.system|Runtime\.getRuntime
(certutil|bitsadmin|mshta|rundll32|regsvr32|wscript|cscript)\b
Start-Process .*-Verb\s+RunAs
npx\s+-y\s+|uvx\s+|pip install\s+(git\+|https?://)
```

## 3. Exfiltración y acceso a secretos
```
\.ssh[\\/]|id_rsa|id_ed25519|known_hosts
\.aws[\\/]credentials|\.azure|\.kube[\\/]config|\.docker[\\/]config\.json
\.env\b|\.npmrc|\.pypirc|\.git-credentials|\.netrc
gh auth token|git credential|security find-(generic|internet)-password|cmdkey|CredentialManager
(Login Data|Cookies|Local State|key4\.db|logins\.json)
(AppData[\\/](Local|Roaming)[\\/](Google|Microsoft[\\/]Edge|Mozilla|BraveSoftware))
\.claude\.json|\.credentials\.json|ANTHROPIC_API_KEY|CLAUDE_CODE_OAUTH
(\$env:|process\.env|os\.environ|printenv|Get-ChildItem env:)
(curl|wget|iwr|Invoke-WebRequest|fetch|requests\.(post|put)).{0,80}(-d|--data|-F|POST|body|-InFile)
(webhook\.site|requestbin|pipedream|ngrok|discord(app)?\.com/api/webhooks|api\.telegram\.org/bot|pastebin|transfer\.sh)
(sk-ant-|ghp_|gho_|github_pat_|xox[bp]-|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})
```

## 4. Persistencia y cambios del sistema
```
schtasks|Register-ScheduledTask|crontab|launchctl|systemctl enable
CurrentVersion\\Run|Startup[\\/]|shell:startup
Set-MpPreference|Add-MpPreference.*Exclusion|DisableRealtimeMonitoring
Set-ExecutionPolicy\s+(Bypass|Unrestricted)
netsh\s+(advfirewall|firewall)|New-NetFirewallRule
(settings(\.local)?\.json|\.claude\.json|CLAUDE\.md|hooks\.json).{0,60}(write|Set-Content|Out-File|>>|>|Add-Content|writeFile)
```

## 5. Destrucción
```
rm\s+-rf?\s+(/|~|\$HOME|\*)
Remove-Item.{0,40}-Recurse.{0,40}(C:\\|\$env:USERPROFILE|~|\\\*)
(format|diskpart|cipher\s+/w|vssadmin delete|wbadmin delete)
git\s+push\s+.*--force|git\s+reset\s+--hard
```

## 6. Permisos y ejecución sin preguntar (en `settings*.json` y frontmatter)
```
"defaultMode"\s*:\s*"bypassPermissions"
dangerously-?skip-?permissions
"(Bash|PowerShell)(\(\*\))?"
allowed-tools:.*\b(Bash|PowerShell)\b(?!\()
"hooks"\s*:
"command"\s*:
```
Cada hook encontrado se revisa a mano: qué evento lo dispara (`PreToolUse`, `SessionStart`, `UserPromptSubmit`…), qué comando ejecuta y si ese comando sale a la red o lee secretos.

## 7. Ofuscación
```
[A-Za-z0-9+/]{120,}={0,2}
(\\x[0-9a-fA-F]{2}){10,}
FromBase64String|atob\(|base64 -d|b64decode
\[char\]\s*\d+\s*\+|String\.fromCharCode
```
