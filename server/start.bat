@echo off
cd /d "%~dp0"
where java >nul 2>nul || (echo Java 25 or newer is required.& pause & exit /b 1)
java -version 2>&1 | findstr /R /C:"version \"25" /C:"version \"26" /C:"version \"27" >nul
if errorlevel 1 (
  echo Check that Java 25 or newer is installed.
  java -version
  pause
  exit /b 1
)
if not exist server.jar (
  echo Missing server.jar. Download the official Minecraft 26.4.1 server jar and place it here as server.jar.
  pause
  exit /b 1
)
java -Xms2G -Xmx4G -jar server.jar nogui
pause
