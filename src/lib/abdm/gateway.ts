import type { AbdmService } from "./service";
import type { AbhaProfile, OtpChallenge, OtpChannel } from "./types";

/**
 * Typed gateway interface for ABDM operations.
 * In mock mode, `createMockAbdmService` implements this directly.
 * In production, a backend-proxied implementation replaces it without changing UI callers.
 */
export interface AbdmGateway extends AbdmService {
  searchByAddress(
    orgId: string,
    address: string
  ): Promise<{ address: string; authMethods: OtpChannel[] }>;
  searchByMobile(orgId: string, mobile: string): Promise<AbhaProfile[]>;
  requestMobileProfileOtp(
    orgId: string,
    profile: AbhaProfile,
    channel: OtpChannel
  ): Promise<OtpChallenge>;
}
