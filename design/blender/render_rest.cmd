@echo off
rem The smaller pieces that share the aronai weave, one after another (the shrine runs separately).
cd /d "%~dp0"
call "%~dp0blender.cmd" -b -P render_toran.py
call "%~dp0blender.cmd" -b -P render_pandal.py -- bathou
call "%~dp0blender.cmd" -b -P render_aronai.py -- hang
call "%~dp0blender.cmd" -b -P render_objects.py -- fold-aronai plate
call "%~dp0blender.cmd" -b -P render_steps.py -- arrive
