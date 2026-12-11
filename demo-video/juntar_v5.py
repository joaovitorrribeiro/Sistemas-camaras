import json, subprocess
OLD='/mnt/user-data/uploads/5465a0fc-68cb899d-a604-4e5a-8357-41a61840f3e3.mp3'
NEW='/mnt/user-data/uploads/1ed3eb26-2c52bed3-80c7-4339-8549-77f513228d6b.mp3'
oS=[0,12.669388,17.81551,22.099592,25.260408,32.026122,38.138776,45.296327,49.084082,55.431837,61.962449,65.828571,76.199184,84.48,87.484082,89.443265,97.567347,106.161633,110.210612,117.211429,123.637551,132.623673,140.251429,146.050612,152.241633,159.242449,165.433469,169.142857,174.471837,180.58449,183.353469,187.794286,192.470204,196.597551,199.993469,202.422857,205.97551]
oD=json.load(open('/home/claude/demo/narr/durs.json'))
nS=[0,3.395918,10.475102,17.240816,21.681633,29.387755,35.657143,44.016327,47.882449,52.636735,59.402449]
nD=[3.396,7.079,6.766,4.441,7.706,6.269,8.359,3.866,4.754,6.766,4.519]
ini=json.load(open('video/inicios.json'))
parts=[]; labels=[]
for k,t in ini.items():
    src,i = (1,int(k[1:])) if k[0]=='o' else (2,int(k[1:]))
    s,d = (oS[i],oD[i]) if src==1 else (nS[i],nD[i])
    ms=int(t*1000); L=f"a{len(labels)}"
    parts.append(f"[{src}:a]atrim=start={s}:duration={d+0.05},asetpts=PTS-STARTPTS,adelay={ms}|{ms}[{L}]"); labels.append(L)
fc=";".join(parts)+";"+"".join(f"[{l}]" for l in labels)+f"amix=inputs={len(labels)}:normalize=0,loudnorm=I=-16:TP=-1.5[a]"
subprocess.check_call(['ffmpeg','-loglevel','error','-y','-i','video/video_mudo.mp4','-i',OLD,'-i',NEW,'-filter_complex',fc,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','video/narrado.mp4'])
print('ok', len(labels))
