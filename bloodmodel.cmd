@echo off
setlocal
powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "%~dp0tools\bloodmodel.ps1" %*
exit /b %errorlevel%
