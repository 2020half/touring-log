@echo off
cd /d "%~dp0"
node refresh-prices.cjs
start "" "%~dp0index.html"
