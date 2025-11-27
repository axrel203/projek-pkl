const bcrypt = require('bcryptjs');

const password = process.argv[2] || 'member123';
const saltRounds = 10;

console.log('Generating hash for password:', password);

bcrypt.hash(password, saltRounds, function(err, hash) {
    if (err) {
        console.error('Error generating hash:', err);
        return;
    }
    console.log('---------------------------------------------------');
    console.log('Hash:', hash);
    console.log('---------------------------------------------------');
    console.log('Copy this hash and update your database user password.');
});
