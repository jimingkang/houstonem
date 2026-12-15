import { addCustomer } from './db.mjs';
import { transaction } from './transactions.mjs';
import { adminPasswordRecord } from './builtin-admin.mjs';

export async function seedPostgresDemo(db, schema) {
  if (db.dialect === 'postgres' && schema !== 'houstonem_demo') throw new Error('Demo accounts require the houstonem_demo schema.');
  await transaction(db, async tx => {
    if (tx.dialect === 'postgres') await tx.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get('houstonem-demo-users');
    if (!await tx.prepare('SELECT 1 FROM customers WHERE email=?').get('test')) {
      await addCustomer(tx,'test','test','Test Customer','Test Company');
    }
    if (!await tx.prepare('SELECT 1 FROM customers WHERE email=?').get('admin')) {
      const { salt, password_hash } = adminPasswordRecord();
      const { id } = await tx.prepare('INSERT INTO customers(email,name,company,salt,password_hash) VALUES(?,?,?,?,?) RETURNING id').get('admin','Demo Administrator','Houston Electron Microscopy',salt,password_hash);
      await tx.prepare('INSERT INTO administrators(customer_id) VALUES(?)').run(id);
    }
  });
}
