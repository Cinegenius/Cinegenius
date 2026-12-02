The one-second lime video is synthetic: no people, sound, uploaded files or third-party footage.

Generated locally with Ubuntu FFmpeg 6.1.1/libx264, solely as a parser/upload/browser fixture:

`ffmpeg -f lavfi -i color=c=lime:s=160x120:d=1:r=10 -c:v libx264 -pix_fmt yuv420p -movflags +faststart -an synthetic-lime.mp4`

FFmpeg is a test preparation tool only, not an application dependency or production subprocess.
