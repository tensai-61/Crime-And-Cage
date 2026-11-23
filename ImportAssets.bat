@echo off
rem Ultra Us - YEDEK: modelleri (karakter + Skeld) editor acmadan ice aktarir.
rem Normalde gerekmez: editor ilk acilista bunu kendisi yapar. Sadece Output Log'da "UltraUs import" hatasi varsa calistir.
rem Editor ACIKKEN calistirma (once kapat).
setlocal
set "PROJ=%~dp0UltraUs.uproject"
set "SCRIPT=%~dp0Content\Python\ultraus_import_cli.py"
set "UE="
for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\EpicGames\Unreal Engine\5.8" /v InstalledDirectory 2^>nul ^| find "InstalledDirectory"') do set "UE=%%B"
if not defined UE set "UE=C:\Program Files\Epic Games\UE_5.8"
set "EXE=%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe"
if not exist "%EXE%" (
  echo UnrealEditor-Cmd.exe bulunamadi: "%EXE%"
  echo UE 5.8 kurulu klasoru kontrol et.
  pause
  exit /b 1
)
echo Motor: "%UE%"
echo Ice aktariliyor, birkac dakika surebilir...
"%EXE%" "%PROJ%" -run=pythonscript -script="%SCRIPT%" -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput
echo.
echo Bitti (cikis kodu %ERRORLEVEL%). Yukarida "UltraUs import: tum modeller hazir" yaziyorsa tamam.
pause
