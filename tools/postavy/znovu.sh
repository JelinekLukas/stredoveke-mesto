#!/bin/bash
# vyrobí js/telo.js a textures/vlasy.webp ze stažených dat
set -e; cd "$(dirname "$0")"; python3 vyrob.py 0 >data/log0 2>&1 & A=$!; python3 vyrob.py 1 >data/log1 2>&1 & B=$!; wait $A || { tail -3 data/log0; exit 1; }; wait $B || { tail -3 data/log1; exit 1; }
python3 uloz.py ../../js/telo.js ../../textures/vlasy.webp
