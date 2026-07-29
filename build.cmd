@echo off
setlocal
cd /d "%~dp0explorer-shell"
call npm.cmd ci
if errorlevel 1 exit /b %errorlevel%
call npm.cmd run dist
exit /b %errorlevel%
