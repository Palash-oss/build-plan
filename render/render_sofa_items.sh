#!/bin/bash
export OCIO=/home/claude/bvenv/lib/python3.13/site-packages/bpy/5.3/datafiles/colormanagement/config.ocio
cd /home/claude/apt
while pgrep -f render_kit_items.sh >/dev/null; do sleep 10; done
/home/claude/bvenv/bin/python config.py -- --cview liv_sofa --outdir cfg/liv_sofa --spp 56 --lspp 32 --items floorlamp,pendants 2>&1 | grep -E "WROTE|CFGDONE|Error|Traceback|line "
python3 combine_items.py cfg/liv_sofa
echo SOFADONE
