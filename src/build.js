// Puts the parts into one page: index.html
// In the repository (src/) the page goes to the root, beside vision/; elsewhere to dist/.
const fs = require('fs'), path = require('path'), r = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const repo = path.basename(__dirname) === 'src', out = path.join(__dirname, repo ? '..' : 'dist'); fs.mkdirSync(out, { recursive: true });
if (!repo) { fs.cpSync(path.join(__dirname, 'phones'), path.join(out, 'phones'), { recursive: true }); for (const f of ['phone.html', 'icon.png']) fs.copyFileSync(path.join(__dirname, f), path.join(out, f)); }
if (!repo) fs.cpSync(path.join(__dirname, 'vision'), path.join(out, 'vision'), { recursive: true }); // MediaPipe and its model, served from the same place as the page
fs.writeFileSync(path.join(out, 'index.html'), r('page.html').replace('/*CODE*/', () => ['engine.js', 'street.js', 'tiles.js', 'names.js', 'faces.js', 'sees.js', 'night.js', 'steady.js', 'hears.js', 'star.js', 'midnight.js', 'booth.js', 'ghosts.js', 'phones.js', 'screen.js', 'app.js'].map(r).join('\n') + (process.argv[2] === 'test' ? '\nself.T={S,steps,STEPS,step,engine:()=>engine,take,SCENES,cur,values,setParty,face,canvas,nextByItself,FX,SEES,FACES,roomHelp,STEADY,NIGHT,HEARS,STAR,NAMING,GHOSTS,BOOTH,MIDNIGHT,PHONES,SCREEN,source:()=>source,watch,step2:v=>v,STREET,resize,surprise};self.noAuto=1;' : '')));
