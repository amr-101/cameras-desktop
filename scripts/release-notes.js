'use strict';
// يطلّع ملاحظات الإصدار الحالي من CHANGELOG.md عشان تظهر للعميل في إشعار التحديث
const fs = require('fs'), v = require('../package.json').version, t = fs.readFileSync('CHANGELOG.md', 'utf8').replace(/\r\n/g, '\n');
const m = t.split(/^## /m).find(s => s.split('\n')[0].trim().split(/\s/)[0] === v);
if (!m) { console.error('CHANGELOG.md مفيهوش قسم للإصدار ' + v); process.exit(1); }
fs.writeFileSync('release-notes.md', m.split('\n').slice(1).join('\n').trim() + '\n'); console.log('release notes ' + v);
