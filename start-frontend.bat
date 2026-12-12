@echo off
setlocal EnableExtensions
cd /d "%~dp0frontend"

echo ===============================================
echo   RasoiCraft Frontend
echo ===============================================
echo.

rem Stop stale Next.js cache from a previous path or folder name.
if exist ".next" rmdir /s /q ".next"

rem Install only when dependencies are missing.
if not exist "node_modules\next\package.json" (
  echo Installing frontend packages...
  call npm ci --registry=https://registry.npmjs.org/
  if errorlevel 1 goto :error
)

call npm run dev
if errorlevel 1 goto :error

goto :end

:error
echo.
echo Frontend failed to start. Copy the complete error from this window.
pause
exit /b 1

:end
endlocal
