#!/bin/bash
export OCIO=/home/claude/bvenv/lib/python3.13/site-packages/bpy/5.3/datafiles/colormanagement/config.ocio
cd /home/claude/apt
P=/home/claude/bvenv/bin/python
$P config.py -- --cview liv_tv --outdir cfg/liv_tv --spp 56 --lspp 32 --items tv75,soundbar,ac,fan,floorlamp 2>&1 | grep -E "WROTE|CFGDONE|Error|Traceback"
$P config.py -- --cview kitchen --outdir cfg/kitchen --spp 56 --lspp 32 2>&1 | grep -E "WROTE|CFGDONE|Error|Traceback"
$P config.py -- --cview liv_sofa --outdir cfg/liv_sofa --spp 56 --lspp 32 2>&1 | grep -E "WROTE|CFGDONE|Error|Traceback"
echo ALLCFG
