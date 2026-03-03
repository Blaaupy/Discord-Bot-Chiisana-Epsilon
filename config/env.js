const REQUIRED_ENV_VARS = [
  { key: 'TOKEN',        description: 'Token du bot Discord'        },
  { key: 'CLIENT_ID',   description: 'ID de l\'application Discord' },
  { key: 'MONGODB_URI', description: 'URI de connexion MongoDB'     },
]

export function validateEnv() {
  const missing = []

  // Check each required variable
  for (const { key, description } of REQUIRED_ENV_VARS) {
    if (!process.env[key]?.trim()) {
      missing.push(`  ❌ ${key} — ${description}`)
    }
  }

  // Exit early if any variable is missing
  if (missing.length > 0) {
    console.error('\n🚨 Variables d\'environnement manquantes :')
    console.error(missing.join('\n'))
    console.error('\n👉 Vérifie ton fichier .env\n')
    process.exit(1)
  }

  console.log('✅ Variables d\'environnement validées')
}
