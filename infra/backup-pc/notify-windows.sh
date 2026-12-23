#!/usr/bin/env bash
# Shows a Windows notification from WSL: notify-windows.sh "message"
set -euo pipefail
POWERSHELL=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe
TEXT="${1//\'/\'\'}"
SCRIPT="
\$ErrorActionPreference = 'Stop'
\$ProgressPreference = 'SilentlyContinue'
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
\$text = [System.Security.SecurityElement]::Escape('$TEXT')
\$xml = New-Object Windows.Data.Xml.Dom.XmlDocument
\$xml.LoadXml('<toast><visual><binding template=\"ToastGeneric\"><text>Sauvegardes Spinema</text><text>' + \$text + '</text></binding></visual></toast>')
\$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier(\$app).Show([Windows.UI.Notifications.ToastNotification]::new(\$xml))
"
cd /mnt/c
"$POWERSHELL" -NoProfile -NonInteractive -EncodedCommand "$(iconv -t UTF-16LE <<< "$SCRIPT" | base64 -w0)" > /dev/null
