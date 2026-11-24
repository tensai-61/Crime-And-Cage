@echo off
rem Ultra Us - TEMIZ DERLEME: eski derlemeyi siler, C++'i bastan derler, editoru acar.
rem Her git pull'dan sonra bunu cift tikla. Editor KAPALI olmali.
setlocal
cd /d "%~dp0"
set "PROJ=%~dp0UltraUs.uproject"
tasklist /FI "IMAGENAME eq UnrealEditor.exe" 2>nul | find /I "UnrealEditor.exe" >nul
if not errorlevel 1 (
  echo Unreal Editor acik. Once kapat, sonra tekrar calistir.
  pause
  exit /b 1
)
set "UE="
for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\EpicGames\Unreal Engine\5.8" /v InstalledDirectory 2^>nul ^| find "InstalledDirectory"') do set "UE=%%B"
if not defined UE set "UE=C:\Program Files\Epic Games\UE_5.8"
set "BUILD=%UE%\Engine\Build\BatchFiles\Build.bat"
if not exist "%BUILD%" (
  echo Build.bat bulunamadi: "%BUILD%"
  echo UE 5.8 kurulu klasoru kontrol et.
  pause
  exit /b 1
)
rem Bellek yetmezligine karsi paralel derlemeyi sinirla (yoksa kopyala)
if not exist "%APPDATA%\Unreal Engine\UnrealBuildTool\BuildConfiguration.xml" (
  mkdir "%APPDATA%\Unreal Engine\UnrealBuildTool" 2>nul
  copy /Y "%~dp0Docs\BuildConfiguration.xml" "%APPDATA%\Unreal Engine\UnrealBuildTool\BuildConfiguration.xml" >nul
)
echo Eski derleme siliniyor (Binaries, Intermediate)...
if exist Binaries rmdir /S /Q Binaries
if exist Intermediate rmdir /S /Q Intermediate
echo Derleniyor, birkac dakika surebilir...
call "%BUILD%" UltraUsEditor Win64 Development -Project="%PROJ%" -WaitMutex
if errorlevel 1 (
  echo.
  echo DERLEME HATASI. Yukaridaki kirmizi satirlari ve Saved\Logs altini gonder.
  pause
  exit /b 1
)
if not exist "Binaries\Win64\UnrealEditor-UltraUs.dll" (
  echo UnrealEditor-UltraUs.dll olusmadi. Bu pencerenin tamamini gonder.
  pause
  exit /b 1
)
echo Derleme tamam. Editor aciliyor...
start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%PROJ%"
