const dns = require('dns');
const mongoose = require('mongoose');
const User = require('../models/User');
const seedDemoData = require('../utils/seedDemo');

const PUBLIC_DNS_SERVERS = ['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4'];
const LOOPBACK_DNS = new Set(['127.0.0.1', '::1', 'localhost']);

let connectionPromise = null;
let autoSeedDone = false;
let lastDbError = null;
let reconnectTimer = null;

/**
 * Ensures Node's c-ares DNS resolver has reachable DNS servers for MongoDB Atlas SRV lookups.
 * On Windows/Node v24+, dns.getServers() often defaults to ['127.0.0.1'], causing querySrv ECONNREFUSED.
 */
function configureDnsForAtlas(forcePublic = false) {
  const configured = process.env.DNS_SERVERS
    ? process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean)
    : PUBLIC_DNS_SERVERS;

  const current = dns.getServers();
  const onlyLoopback = current.length === 0 || current.every((s) => LOOPBACK_DNS.has(s));

  if (forcePublic || onlyLoopback) {
    dns.setServers(configured);
  }
}

/**
 * Fallback resolver that translates a mongodb+srv:// URI into a standard mongodb:// shard URI
 * using an isolated dns.Resolver pointed at public DNS servers.
 */
async function resolveSrvToStandardUri(srvUri) {
  if (!srvUri || !srvUri.startsWith('mongodb+srv://')) {
    return srvUri;
  }

  const parsed = new URL(srvUri);
  const resolver = new dns.Resolver();
  resolver.setServers(PUBLIC_DNS_SERVERS);

  const srvRecords = await new Promise((resolve, reject) => {
    resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`, (err, records) => {
      if (err) reject(err);
      else resolve(records);
    });
  });

  if (!srvRecords || srvRecords.length === 0) {
    throw new Error(`No SRV records found for _mongodb._tcp.${parsed.hostname}`);
  }

  let txtParams = new URLSearchParams();
  try {
    const txtRecords = await new Promise((resolve, reject) => {
      resolver.resolveTxt(parsed.hostname, (err, records) => {
        if (err) reject(err);
        else resolve(records);
      });
    });
    const flatTxt = (txtRecords || []).map((chunks) => chunks.join('')).join('&');
    if (flatTxt) {
      txtParams = new URLSearchParams(flatTxt);
    }
  } catch {
    // TXT record is optional
  }

  const mergedParams = new URLSearchParams(txtParams.toString());
  parsed.searchParams.forEach((value, key) => {
    mergedParams.set(key, value);
  });
  if (!mergedParams.has('tls') && !mergedParams.has('ssl')) {
    mergedParams.set('tls', 'true');
  }

  const hosts = srvRecords.map((rec) => `${rec.name}:${rec.port || 27017}`).join(',');
  const auth = parsed.username
    ? `${parsed.username}:${parsed.password}@`
    : '';
  const dbPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/test';

  return `mongodb://${auth}${hosts}${dbPath}?${mergedParams.toString()}`;
}

async function seedIfEmpty() {
  if (autoSeedDone || process.env.AUTO_SEED_ON_EMPTY === 'false') {
    return;
  }
  autoSeedDone = true;
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const result = await seedDemoData();
      console.log('Empty database detected — seeded starter demo dataset:', result?.summary || 'done');
    }
  } catch (err) {
    console.warn('Auto-seed check warning:', err.message);
  }
}

function scheduleReconnect() {
  if (reconnectTimer || mongoose.connection.readyState === 1) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectDB({ autoSeed: true }).catch(() => {});
  }, 5000);
  if (typeof reconnectTimer.unref === 'function') {
    reconnectTimer.unref();
  }
}

async function connectDB({ uri = process.env.MONGODB_URI, autoSeed = true } = {}) {
  if (!uri) {
    lastDbError = 'MONGODB_URI is not defined in server/.env';
    throw new Error(lastDbError);
  }

  if (mongoose.connection.readyState === 1) {
    if (autoSeed) await seedIfEmpty();
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    const isSrv = uri.startsWith('mongodb+srv://');
    if (isSrv) {
      configureDnsForAtlas(false);
    }

    const connectOptions = {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    };

    try {
      await mongoose.connect(uri, connectOptions);
    } catch (primaryErr) {
      const msg = primaryErr?.message || '';
      const isDnsError =
        isSrv &&
        (primaryErr?.syscall === 'querySrv' ||
          msg.includes('querySrv') ||
          msg.includes('ECONNREFUSED') ||
          msg.includes('ENOTFOUND') ||
          msg.includes('ETIMEOUT'));

      if (!isDnsError) {
        throw primaryErr;
      }

      console.warn('SRV lookup failed with current DNS; retrying via public DNS resolver...');
      configureDnsForAtlas(true);
      try {
        await mongoose.connect(uri, connectOptions);
      } catch {
        const directUri = await resolveSrvToStandardUri(uri);
        await mongoose.connect(directUri, connectOptions);
      }
    }

    lastDbError = null;
    // Migrate legacy attendance unique index (student_1_date_1_subject_1 -> includes periodNumber)
    try {
      const attCol = mongoose.connection.db.collection('attendances');
      const indexes = await attCol.indexes();
      if (indexes.some((ix) => ix.name === 'student_1_date_1_subject_1')) {
        await attCol.dropIndex('student_1_date_1_subject_1');
        console.log('Migrated legacy attendance unique index to period-aware index');
      }
    } catch {
      // Collection may not exist yet on fresh DB
    }
    if (autoSeed) {
      await seedIfEmpty();
    }
    return mongoose.connection;
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    lastDbError = err.message;
    scheduleReconnect();
    throw err;
  } finally {
    connectionPromise = null;
  }
}

mongoose.connection.on('connected', () => {
  lastDbError = null;
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
});

mongoose.connection.on('error', (err) => {
  lastDbError = err.message;
  console.error('MongoDB error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
  scheduleReconnect();
});

function getDbStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
    lastError: lastDbError,
  };
}

/**
 * Express middleware ensuring database is connected before hitting Mongoose models,
 * preventing 10s Mongoose operation buffering timeouts.
 */
async function ensureDatabaseReady(req, res, next) {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  try {
    await connectDB({ autoSeed: !autoSeedDone });
    if (mongoose.connection.readyState === 1) {
      return next();
    }
  } catch (err) {
    return res.status(503).json({
      message: 'Database connection unavailable. Verify MongoDB Atlas IP whitelist, credentials, and DNS.',
      error: err.message,
    });
  }
  return res.status(503).json({
    message: 'Database is still connecting. Please retry in a moment.',
  });
}

module.exports = {
  connectDB,
  ensureDatabaseReady,
  getDbStatus,
  configureDnsForAtlas,
};
