set -e
cd /workspace/game/zombie
cat src/p1_core.js src/p2_world.js src/p3_fx.js src/p4_actors.js src/p5_play.js src/p6_main.js > src/game.js
npx esbuild src/game.js --bundle --format=esm --minify --loader:.glb=dataurl --loader:.mp3=dataurl --outfile=dist/game.js --log-level=warning
python3 - <<'PY'
import base64,os
h=open('src/shell_head.html').read()
h=h.replace('__VZBOLD__',base64.b64encode(open('assets/vz-Bold.woff2','rb').read()).decode()).replace('__VZBLACK__',base64.b64encode(open('assets/vz-Black.woff2','rb').read()).decode())
j=open('dist/game.js').read().replace('</script','<\\/script')
open('dist/index.html','w').write(h+'<script type="module">\n'+j+'\n</script>\n</body>\n</html>\n')
print(os.path.getsize('dist/index.html')//1024,'KB')
PY
