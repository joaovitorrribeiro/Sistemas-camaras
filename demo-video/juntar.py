# Uso: python3 juntar.py <narracao_completa.mp3> <saida.mp4>
import json, subprocess, sys
src, out = sys.argv[1], sys.argv[2]
starts = [0,12.669388,17.81551,22.099592,25.260408,32.026122,38.138776,45.296327,49.084082,55.431837,61.962449,65.828571,76.199184,84.48,87.484082,89.443265,97.567347,106.161633,110.210612,117.211429,123.637551,132.623673,140.251429,146.050612,152.241633,159.242449,165.433469,169.142857,174.471837,180.58449,183.353469,187.794286,192.470204,196.597551,199.993469,202.422857,205.97551]
durs = json.load(open('/home/claude/demo/narr/durs.json'))
ini = json.load(open('/home/claude/demo/video2/inicios.json'))
video = '/home/claude/demo/video2/video_mudo.mp4'
parts = []
for i,(s,d,t) in enumerate(zip(starts,durs,ini)):
    ms = int(t*1000)
    parts.append(f"[1:a]atrim=start={s}:duration={d+0.05},asetpts=PTS-STARTPTS,adelay={ms}|{ms}[a{i}]")
mix = "".join(f"[a{i}]" for i in range(len(starts)))
fc = ";".join(parts) + f";{mix}amix=inputs={len(starts)}:normalize=0,loudnorm=I=-16:TP=-1.5[a]"
subprocess.check_call(['ffmpeg','-loglevel','error','-y','-i',video,'-i',src,'-filter_complex',fc,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',out])
print('ok', out)
