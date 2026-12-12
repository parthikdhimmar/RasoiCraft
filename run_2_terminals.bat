@echo off
start "RasoiCraft API (5001)" cmd /k "cd /d F:\parthik\RasoiCraft\RecipeAPI && dotnet run --urls http://localhost:5001"
start "RasoiCraft Frontend (3003)" cmd /k "cd /d F:\parthik\RasoiCraft\frontend && npm run dev"
