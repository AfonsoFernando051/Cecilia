import { DISPLAY_NAME_MAX_LENGTH, isValidEmail, normalizeEmail } from '@missa/domain';
import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { z } from 'zod';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';

const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
/** O Google emite com as duas grafias. */
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export interface GoogleProfile {
  /** `sub`: identifica a conta do Google; o e-mail pode mudar. */
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

const claimsSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().transform(normalizeEmail).refine(isValidEmail),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

/** Defeitos do token apresentado. Qualquer outra falha é não ter conseguido conferi-lo. */
const TOKEN_FAULTS = [
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSMultipleMatchingKeys,
  errors.JWKSNoMatchingKey,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWTClaimValidationFailed,
  errors.JWTExpired,
  errors.JWTInvalid,
];

const refused = () => new UnauthorizedException('invalid_google_credential');
const unavailable = () => new ServiceUnavailableException('google_sign_in_unavailable');

function profileOf(payload: unknown): GoogleProfile {
  const claims = claimsSchema.safeParse(payload);
  if (!claims.success) throw refused();
  const { sub, email, name } = claims.data;
  const displayName = name?.trim() || email.slice(0, email.indexOf('@'));
  return { subject: sub, email, displayName: displayName.slice(0, DISPLAY_NAME_MAX_LENGTH) };
}

/** Confere o token de identidade que o app recebeu do Google (ADR-012). */
@Injectable()
export class GoogleIdTokens {
  private readonly logger = new Logger(GoogleIdTokens.name);
  /** `null` enquanto o client ID não está configurado. */
  private readonly google;

  constructor(@Inject(API_CONFIG) { google }: ApplicationConfig) {
    this.google = google
      ? {
          audience: google.clientId,
          keys: createRemoteJWKSet(new URL(google.jwksUrl ?? GOOGLE_KEYS_URL)),
        }
      : null;
  }

  async verify(idToken: string): Promise<GoogleProfile> {
    if (!this.google) throw unavailable();
    try {
      const { payload } = await jwtVerify(idToken, this.google.keys, {
        issuer: GOOGLE_ISSUERS,
        audience: this.google.audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp'],
      });
      return profileOf(payload);
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      if (TOKEN_FAULTS.some((fault) => error instanceof fault)) throw refused();
      this.logger.error('Google signing keys could not be used');
      throw unavailable();
    }
  }
}
