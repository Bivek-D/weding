@echo off
rem The stage's props with their full textures (the shrine runs separately: render_pandal.py -- altar).
cd /d "%~dp0"
call "%~dp0blender.cmd" -b -P render_toran.py
call "%~dp0blender.cmd" -b -P render_opening.py -- swag strand
call "%~dp0blender.cmd" -b -P render_pandal.py -- banana bush lamp lamps3 palm bathou
