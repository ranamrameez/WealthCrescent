function readFirebaseConfig(env) {
  const enabled = env.ACCOUNT_SUMMARY_ENABLED;
  if (!enabled || enabled === 'false') return null;
  if (enabled !== 'true') throw new Error('ACCOUNT_SUMMARY_ENABLED must be true or false');

  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is required for account summary');

  const database = URL.parse(env.FIREBASE_DATABASE_URL ?? '');
  if (!database || database.protocol !== 'https:'
      || !/^[a-z0-9-]+\.(?:firebaseio\.com|(?:[a-z0-9-]+\.)?firebasedatabase\.app)$/u.test(database.hostname)
      || database.pathname !== '/' || database.port || database.username || database.password
      || database.search || database.hash) {
    throw new Error('FIREBASE_DATABASE_URL must be the HTTPS root of a Firebase Realtime Database');
  }

  return { projectId, databaseURL: database.origin };
}

async function loadFirebaseAdmin() {
  const [{ initializeApp, deleteApp }, { getAuth }, { getDatabase }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
    import('firebase-admin/database'),
  ]);
  return { initializeApp, deleteApp, getAuth, getDatabase };
}

export async function configureFirebaseAccountSummary({
  env,
  createService,
  loadAdmin = loadFirebaseAdmin,
}) {
  const configuration = readFirebaseConfig(env);
  if (!configuration) return undefined;

  // initializeApp uses Application Default Credentials when credential is omitted.
  const { initializeApp, deleteApp, getAuth, getDatabase } = await loadAdmin();
  const app = initializeApp(configuration);
  try {
    const getAccountSummary = await createService({ auth: getAuth(app), database: getDatabase(app) });
    return { getAccountSummary, close: () => deleteApp(app) };
  } catch (error) {
    await deleteApp(app);
    throw error;
  }
}
