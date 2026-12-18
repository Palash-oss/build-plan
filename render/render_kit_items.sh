#!/bin/bash
export OCIO=/home/claude/bvenv/lib/python3.13/site-packages/bpy/5.3/datafiles/colormanagement/config.ocio
cd /home/claude/apt
while pgrep -f render_cfg2.sh >/dev/null; do sleep 10; done
/home/claude/bvenv/bin/python config.py -- --cview kitchen --outdir cfg/kitchen --spp 56 --lspp 32 --items fridge_single,fridge_double,fridge_sbs,microwave,dishwasher 2>&1 | grep -E "WROTE|CFGDONE|Error|Traceback|line "
python3 combine_items.py cfg/kitchen
echo KITDONE
