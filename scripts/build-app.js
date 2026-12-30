'use strict';
// يجمّع ملفات src في صفحة واحدة: app/index.html (نفس الصفحة بتشتغل في البرنامج وفي المتصفح)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = d => fs.readdirSync(path.join(root, d)).sort().map(f => fs.readFileSync(path.join(root, d, f), 'utf8').replace(/\r\n/g, '\n'));
const pkg = require('../package.json');
const js = "'use strict';\nconst APP_VERSION = '" + pkg.version + "';\n" + read('src/js').map(s => s.replace(/^'use strict';\n/, '')).join('\n').replace(/<\/script>/g, '<\\/script>');
new Function(js.replace(/^/, '')); // يوقف البناء لو فيه خطأ كتابة
const html = fs.readFileSync(path.join(root, 'src/shell.html'), 'utf8').replace(/\r\n/g, '\n').replace('/*CSS*/', () => read('src/css').join('\n')).replace('/*JS*/', () => js);
fs.mkdirSync(path.join(root, 'app'), { recursive: true });
fs.writeFileSync(path.join(root, 'app/index.html'), html);
console.log('app/index.html', Math.round(html.length / 1024) + ' KB', 'v' + pkg.version);
