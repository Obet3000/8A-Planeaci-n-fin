const {join} = require('node:path');

module.exports = ({env}) => {
  const archivo = env('DATABASE_FILENAME', '.tmp/data.db');
  return {
    connection: {
      client: 'sqlite',
      connection: {filename: join(__dirname, '..', archivo)},
      useNullAsDefault: true
    }
  };
};
