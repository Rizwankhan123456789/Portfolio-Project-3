@echo off
title Portfolio Project 3 - Study Habits Survey
cd /d "%~dp0"
node server.js
if errorlevel 1 pause
