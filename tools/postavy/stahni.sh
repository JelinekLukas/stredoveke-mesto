#!/bin/bash
# Stáhne podklady těla z projektu MakeHuman (CC0, volné dílo) do data/ a vyrobí js/telo.js.
# Potřebuje: pip install numpy scipy trimesh embreex fast-simplification scikit-image pillow
set -e; cd "$(dirname "$0")"; mkdir -p data/t
Z=https://raw.githubusercontent.com/makehumancommunity/makehuman/master; M=makehuman/data; T=$M/targets
g(){ [ -s "data/$2" ] || curl -fsSL --retry 3 -o "data/$2" "$Z/$1"; }
g LICENSE.ASSETS.md LICENSE.ASSETS.md; g $M/3dobjs/base.obj base.obj; g $M/rigs/default.mhskel default.mhskel; g $M/rigs/default_weights.mhw default_weights.mhw
for a in caucasian-{female,male}-{old,young} universal-female-young-averagemuscle-averageweight universal-male-{old,young}-averagemuscle-averageweight universal-male-young-maxmuscle-averageweight; do g $T/macrodetails/$a.target t/$a.target; done
for p in female male; do
  for a in ideal uncommon; do n=$p-young-averagemuscle-averageweight-${a}proportions.target; g $T/macrodetails/proportions/$n t/$n; done
  for a in min max; do n=$p-young-averagemuscle-averageweight-${a}height.target; g $T/macrodetails/height/$n t/$n; done
done
for a in eye-left-closure eye-right-closure mouth-corner-puller mouth-open mouth-part-later; do g $T/expression/units/caucasian/$a.target t/$a.target; done
# účesy MakeHuman a jeho komunity (CC0), sbalené v balíčku ara3d-data
mkdir -p data/ucesy; A=https://cdn.jsdelivr.net/npm/ara3d-data@1.4.0
h(){ [ -s "data/ucesy/$2" ] || curl -fsSL --retry 3 -o "data/ucesy/$2" "$A/$1"; }
h LICENSE.txt LICENSE.txt
for a in short02 short04 culturalibre_hair_02 toigo_blunt_bob long01 braid01 elvs_double_mh_braid rehmanpolanski_hair_bun_brown; do h assets/proxies/hair_$a.pack hair_$a.pack; h assets/textures/hair_${a}_dye.png hair_${a}_dye.png; done
bash znovu.sh
