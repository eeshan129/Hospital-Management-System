const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const readline = require('readline');
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/database');

function askHidden(promptText) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(promptText, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });
    const origWrite = rl._writeToOutput;
    let muted = false;
    rl._writeToOutput = (str) => {
      if (muted && !str.includes('\n') && !str.includes('\r')) return;
      origWrite.call(rl, str);
    };
    process.stdout.write(promptText);
    muted = true;
    rl.question('', (answer) => {
      muted = false;
      rl.close();
      process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

async function resolvePasswords() {
  let adminPassword = process.env.ADMIN_SETUP_PASSWORD;
  let staffPassword = process.env.DEMO_ROLE_PASSWORD;

  if (!adminPassword) {
    adminPassword = await askHidden('Enter password for initial Administrator (min 8 chars): ');
    if (!staffPassword) {
      staffPassword = await askHidden(
        'Enter password for Doctor/Receptionist/Pharmacist role accounts (leave blank to skip): '
      );
    }
  } else if (!staffPassword) {
    console.log('DEMO_ROLE_PASSWORD not set; skipping Doctor/Receptionist/Pharmacist demo accounts.');
  }

  if (!adminPassword || adminPassword.length < 8) {
    throw new Error('Administrator password must be at least 8 characters. Set ADMIN_SETUP_PASSWORD or enter it interactively.');
  }

  return { adminPassword, staffPassword: staffPassword || null };
}

async function upsertUser(client, { username, email, fullName, roleName, password }) {
  const roleRes = await client.query('SELECT role_id FROM roles WHERE role_name = $1', [roleName]);
  if (roleRes.rowCount === 0) {
    throw new Error(`Role "${roleName}" does not exist. Run scripts/init-db.js first.`);
  }
  const roleId = roleRes.rows[0].role_id;
  const passwordHash = await bcrypt.hash(password, 12);

  const userRes = await client.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id, is_active)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     ON CONFLICT (username) DO UPDATE
       SET email = EXCLUDED.email,
           password_hash = EXCLUDED.password_hash,
           full_name = EXCLUDED.full_name,
           role_id = EXCLUDED.role_id,
           is_active = TRUE
     RETURNING user_id, username`,
    [username, email, passwordHash, fullName, roleId]
  );

  return userRes.rows[0];
}

async function runSetup() {
  try {
    const { adminPassword, staffPassword } = await resolvePasswords();

    await withTransaction(async (client) => {
      const admin = await upsertUser(client, {
        username: 'admin',
        email: 'admin@citycare.pk',
        fullName: 'System Administrator',
        roleName: 'Administrator',
        password: adminPassword
      });
      console.log(`Configured Administrator account: ${admin.username}`);

      if (staffPassword) {
        if (staffPassword.length < 8) {
          throw new Error('DEMO_ROLE_PASSWORD must be at least 8 characters.');
        }

        const docUser = await upsertUser(client, {
          username: 'dr.ahmed',
          email: 'ahmed.raza@citycare.pk',
          fullName: 'Dr. Ahmed Raza',
          roleName: 'Doctor',
          password: staffPassword
        });
        await client.query(
          'UPDATE doctors SET user_id = $1 WHERE doctor_code = $2',
          [docUser.user_id, 'DOC-001']
        );
        console.log(`Configured Doctor account: ${docUser.username} (linked to DOC-001)`);

        const recUser = await upsertUser(client, {
          username: 'reception',
          email: 'nadia.farooq@citycare.pk',
          fullName: 'Nadia Farooq',
          roleName: 'Receptionist',
          password: staffPassword
        });
        await client.query(
          'UPDATE staff SET user_id = $1 WHERE staff_code = $2',
          [recUser.user_id, 'STF-001']
        );
        console.log(`Configured Receptionist account: ${recUser.username} (linked to STF-001)`);

        const pharmUser = await upsertUser(client, {
          username: 'pharmacist',
          email: 'zainab.qureshi@citycare.pk',
          fullName: 'Zainab Qureshi',
          roleName: 'Pharmacist',
          password: staffPassword
        });
        await client.query(
          'UPDATE staff SET user_id = $1 WHERE staff_code = $2',
          [pharmUser.user_id, 'STF-002']
        );
        console.log(`Configured Pharmacist account: ${pharmUser.username} (linked to STF-002)`);
      }
    });

    console.log('User setup completed successfully.');
  } catch (err) {
    console.error('User setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runSetup();
