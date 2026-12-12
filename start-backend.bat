@echo off
cd /d "%~dp0RecipeAPI"
dotnet restore
dotnet run --urls http://localhost:5001
pause
