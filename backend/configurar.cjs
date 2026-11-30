const {randomBytes} = require('node:crypto');
const {writeFileSync} = require('node:fs');
const {join} = require('node:path');
const secreto = () => randomBytes(32).toString('base64url');
const variables = {
  APP_KEYS: Array.from({length: 4}, secreto).join(','),
  API_TOKEN_SALT: secreto(),
  ADMIN_JWT_SECRET: secreto(),
  TRANSFER_TOKEN_SALT: secreto(),
  ENCRYPTION_KEY: secreto()
};
try {
  writeFileSync(join(__dirname, '.env'), Object.entries(variables).map(([k, v]) => `${k}=${v}\n`).join(''), {flag: 'wx'});
  console.log('Archivo .env creado.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('El archivo .env ya existe.');
}
