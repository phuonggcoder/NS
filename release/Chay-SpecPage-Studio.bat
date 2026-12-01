@echo off
title SpecPage Studio PC
cd /d "%~dp0.."
if exist "%~dp0SpecPageStudio.exe" (
  start "" "%~dp0SpecPageStudio.exe"
) else (
  node server.mjs
)
