@echo off
node "%~dp0scripts\install-sdk.cjs" %*
exit /b %errorlevel%
