@echo off
echo ========================================================
echo Starting Visa Assistant Mock Server on http://localhost:8080
echo ========================================================
echo.
echo Opening mock portal in default browser...
start http://localhost:8080/tests/mock-portal/mock_portal.html
echo.
python -m http.server 8080
pause
