@echo off
setlocal
set "JIBO_LAUNCHER_DIR=%~dp0"
if exist "%~dp0Jibo SDK.ico" powershell.exe -NoProfile -NonInteractive -Command "$programs = [Environment]::GetFolderPath('Programs'); $root = $env:JIBO_LAUNCHER_DIR; $link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $programs 'Jibo SDK.lnk')); $link.TargetPath = $env:ComSpec; $q = [char]34; $link.Arguments = '/d /c ' + $q + $q + (Join-Path $root 'Jibo SDK.cmd') + $q + $q; $link.WorkingDirectory = $root; $link.IconLocation = (Join-Path $root 'Jibo SDK.ico') + ',0'; $link.Save()" >nul 2>&1
if not defined JIBO_SDK_PROFILE set "JIBO_SDK_PROFILE=%USERPROFILE%\.jibo-sdk-pulsar"
set "PULSAR_HOME=%JIBO_SDK_PROFILE%"
set "ATOM_HOME=%JIBO_SDK_PROFILE%"
if not exist "%JIBO_SDK_PROFILE%" mkdir "%JIBO_SDK_PROFILE%"
if not exist "%JIBO_SDK_PROFILE%\packages\jibo-sdk\package.json" (
  echo Jibo SDK setup is required. Run "SDK Setup\Set Up Jibo SDK.cmd" with the original archive and runtime folder.
)
if "%~1"=="" (
  if not exist "%JIBO_SDK_PROFILE%\examples\hello-jibo\index.html" (
    mkdir "%JIBO_SDK_PROFILE%\examples\hello-jibo"
    xcopy /Q /Y "%~dp0SDK Setup\example\*" "%JIBO_SDK_PROFILE%\examples\hello-jibo\" >nul
  )
  start "" "%~dp0Pulsar\Pulsar.exe" "--user-data-dir=%JIBO_SDK_PROFILE%\electron" "%JIBO_SDK_PROFILE%\examples\hello-jibo"
) else (
  start "" "%~dp0Pulsar\Pulsar.exe" "--user-data-dir=%JIBO_SDK_PROFILE%\electron" %*
)
