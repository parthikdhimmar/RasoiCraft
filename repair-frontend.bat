@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "ROOT=%~dp0"
set "FRONTEND=%~dp0frontend"

echo ===============================================
echo   RasoiCraft Frontend - Clean Repair
echo ===============================================
echo.
echo This removes only generated frontend folders.
echo API, database, images, CSS, JavaScript and routes stay unchanged.
echo.

rem Stop old Next.js processes so locked files can be removed.
taskkill /F /IM node.exe >nul 2>&1

if not exist "%FRONTEND%\package.json" goto :missing

rem Remove only generated folders. The source code is preserved.
if exist "%ROOT%node_modules" rmdir /s /q "%ROOT%node_modules"
if exist "%ROOT%.next" rmdir /s /q "%ROOT%.next"
if exist "%FRONTEND%\node_modules" rmdir /s /q "%FRONTEND%\node_modules"
if exist "%FRONTEND%\.next" rmdir /s /q "%FRONTEND%\.next"
if exist "%FRONTEND%\.turbo" rmdir /s /q "%FRONTEND%\.turbo"

cd /d "%FRONTEND%"

call npm config set registry https://registry.npmjs.org/
if errorlevel 1 goto :error

call npm cache verify
if errorlevel 1 goto :error

echo.
echo Installing exact package-lock versions...
call npm ci --registry=https://registry.npmjs.org/
if errorlevel 1 goto :error

echo.
echo Checking one React and Next.js dependency tree...
call npm ls react react-dom next
if errorlevel 1 goto :error

echo.
echo Checking production build...
call npm run build
if errorlevel 1 goto :error

if exist ".next" rmdir /s /q ".next"

echo.
echo Repair passed. Starting http://localhost:3000/#/home
call npm run dev
if errorlevel 1 goto :error

goto :end

:missing
echo.
echo ERROR: frontend\package.json was not found.
echo Keep this BAT file beside the lowercase frontend folder.
pause
exit /b 1

:error
echo.
echo Repair stopped because a command failed.
echo Copy the complete error from this window.
pause
exit /b 1

:end
endlocal
