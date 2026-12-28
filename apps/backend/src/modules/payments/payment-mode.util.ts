export type ActivePaymentProviderName = 'MOCK' | 'RAZORPAY';

export function resolveConfiguredProvider(
  env: NodeJS.ProcessEnv = process.env,
): ActivePaymentProviderName {
  return env.PAYMENT_PROVIDER === 'RAZORPAY' ? 'RAZORPAY' : 'MOCK';
}

export function hasRealRazorpayKeys(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RAZORPAY_KEY_ID?.trim() || env.RAZORPAY_KEY_SECRET?.trim());
}

export function isDemoPaymentsAllowed(
  providerName: ActivePaymentProviderName,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (providerName !== 'MOCK' || env.PAYMENT_PROVIDER === 'RAZORPAY' || hasRealRazorpayKeys(env)) {
    return false;
  }
  if (env.NODE_ENV === 'production') {
    return env.DEMO_PAYMENTS === 'true';
  }
  return env.DEMO_PAYMENTS !== 'false';
}

export function assertSafePaymentStartup(env: NodeJS.ProcessEnv = process.env): {
  provider: ActivePaymentProviderName;
  demoPaymentsEnabled: boolean;
} {
  const provider = resolveConfiguredProvider(env);
  if (env.DEMO_PAYMENTS === 'true' && (provider === 'RAZORPAY' || hasRealRazorpayKeys(env))) {
    throw new Error(
      '[api] FATAL: DEMO_PAYMENTS=true cannot be enabled when PAYMENT_PROVIDER=RAZORPAY or Razorpay keys are set',
    );
  }
  return {
    provider,
    demoPaymentsEnabled: isDemoPaymentsAllowed(provider, env),
  };
}
