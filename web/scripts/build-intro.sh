#!/usr/bin/env bash
# Intro videolari (yalnizca Muammer'in final intro-v3.mp4'u; v1/v2 kullanilmaz).
#  intro-full.mp4      : v3'un tamami (WTS -> Made with Unreal Engine -> Crime and Cage -> Created by)
#  intro-no-unreal.mp4 : "Made with Unreal Engine" karti cikarilmis surum (oyun TS/Canvas/Electron, Unreal degil)
# Kesim timing.json'a gore: unreal segmenti 8.504-13.358 s, iki yanindaki siyah araliklardan 7.600-13.9795 s
# (=13 vurus @122.28 BPM, muzik ritmi bozulmaz) cikarilir; sesde 0.15 s capraz gecis. H.264/AAC, faststart.
set -euo pipefail
S=${1:-/workspace/crime-and-cage-assets/intro/intro-v3.mp4}
O=$(dirname "$0")/../public/intro; mkdir -p "$O"
ENC="-c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -r 60 -c:a aac -b:a 192k -movflags +faststart"
ffmpeg -y -v error -i "$S" $ENC "$O/intro-full.mp4"
ffmpeg -y -v error -i "$S" -filter_complex "[0:v]trim=0:7.6,setpts=PTS-STARTPTS[v1];[0:v]trim=start=13.9795,setpts=PTS-STARTPTS[v2];[v1][v2]concat=n=2:v=1:a=0[v];[0:a]atrim=0:7.675,asetpts=PTS-STARTPTS[a1];[0:a]atrim=start=13.9045,asetpts=PTS-STARTPTS[a2];[a1][a2]acrossfade=d=0.15:c1=tri:c2=tri[a]" -map "[v]" -map "[a]" $ENC "$O/intro-no-unreal.mp4"
