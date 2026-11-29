import sys, json, subprocess, os
sys.path.insert(0, '.')
import mainost as M
from qa_song import qa
sid, num = sys.argv[1], int(sys.argv[2])
W = '/workspace/qa/music-main/work'; OUT = '/workspace/qa/music-main/songs'; os.makedirs(OUT, exist_ok=True)
from songs import SONGS
title = SONGS[sid]['title']
base = f'{OUT}/{num:02d}_{sid}'
M.encode_opus(f'{W}/{sid}.wav', base + '.ogg', 96)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{W}/{sid}.wav', '-c:a', 'libmp3lame', '-b:a', '192k', '-id3v2_version', '3',
                '-metadata', f'title={title}', '-metadata', 'artist=Glencraft', '-metadata', 'album=Glencraft Main Soundtrack', '-metadata', f'track={num}', base + '.mp3'], check=True)
r = qa(f'{W}/{sid}.wav', f'{W}/{sid}.png'); r['title'] = title; r['num'] = num; r['ogg_bytes'] = os.path.getsize(base + '.ogg')
json.dump(r, open(f'{OUT}/{num:02d}_{sid}.qa.json', 'w'), default=float, indent=1)
print(sid, r['dur'], r['lufs'], r['tp'], r['ogg_bytes'])
