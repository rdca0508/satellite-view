@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
echo ========================================
echo   卫星视角 - 本地/局域网访问
echo ========================================
echo.
echo 正在启动服务器，请稍候...
echo.
echo 本机访问:   http://localhost:5173/
echo 手机/其他电脑（同一WiFi）访问:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
  set IP=%%a
  set IP=!IP: =!
  echo   http://!IP!:5173/
)
echo.
echo 关闭此窗口即停止服务。
echo ========================================
echo.
call npm run dev
pause
