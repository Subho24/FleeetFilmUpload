import mysql from 'mysql2';




async function createConnectionAsync() {
    return new Promise((resolve, reject) => {
        const db = mysql.createConnection({
            host: process.env.MYSQL_HOST,
            user: process.env.MYSQL_USER,
            database: process.env.MYSQL_DATABASE,
            // password: process.env.MYSQL_PASSWORD,
            multipleStatements: true,
        });
        resolve(db);
    });
}

async function connectAsync(db) {
    return new Promise((resolve, reject) => {
        db.connect((err) => {
            if (err) reject(err);
            resolve('DB connected');
        });
    });
}

async function disconnectAsync(db) {
    return new Promise((resolve, reject) => {
        db.end((err) => {
            if (err) reject(err);
            resolve('DB disconnected');
        });
    });
}


async function queryAsync(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}


export { createConnectionAsync, connectAsync, disconnectAsync, queryAsync };