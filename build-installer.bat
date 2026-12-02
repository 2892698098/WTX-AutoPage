@echo off
setlocal
cd /d "%~dp0"

echo [1/3] publish InspectStudio win-x64 (self-contained)
if exist publish\win-x64 rd /s /q publish\win-x64
dotnet publish src\InspectStudio\InspectStudio.csproj -c Release -r win-x64 --self-contained true ^
  -o publish\win-x64 -p:DebugType=None -v minimal || goto :err

echo [2/3] build Inno Setup installer
set "ISCC=%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" (
  echo [ERROR] Inno Setup 6 not found.
  goto :err
)
set "OUTDIR=%TEMP%\InspectStudio-setup-out"
if exist "%OUTDIR%" rd /s /q "%OUTDIR%"
mkdir "%OUTDIR%"
"%ISCC%" /O"%OUTDIR%" /F"InspectStudio-Setup-1.6.2" installer\setup.iss || goto :err
if not exist release mkdir release
move /y "%OUTDIR%\InspectStudio-Setup-1.6.2.exe" release\ >nul || goto :err

echo [3/3] verify output
if not exist publish\win-x64\InspectStudio.exe goto :err
if not exist publish\win-x64\wwwroot\index.html goto :err
if not exist publish\win-x64\runtime\ocr-python\python.exe goto :err
echo DONE: release\InspectStudio-Setup-1.6.2.exe
exit /b 0

:err
echo BUILD FAILED
exit /b 1
