function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Copia .env.example a .env.local.`);
  }
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL");
  },
  get supabaseAnonKey() {
    return required("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  },
  /** Segundo candado: si está definido, solo este correo puede entrar. */
  get allowedEmail() {
    return process.env.ELIZA_ALLOWED_EMAIL?.trim().toLowerCase() || null;
  },
};
