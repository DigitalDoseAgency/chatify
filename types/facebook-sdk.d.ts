/**
 * Global TypeScript ambient declarations for Meta Facebook JavaScript SDK (v26.0)
 * Official Meta Docs: https://developers.facebook.com/docs/javascript/reference
 */

export interface FbInitParams {
  appId: string;
  cookie?: boolean;
  xfbml?: boolean;
  version: string;
  autoLogAppEvents?: boolean;
}

export interface FbAuthResponse {
  accessToken?: string;
  code?: string;
  expiresIn?: number | string;
  reauthorize_required_in?: number;
  signedRequest?: string;
  userID?: string;
  graphDomain?: string;
}

export interface FbLoginResponse {
  authResponse?: FbAuthResponse | null;
  status: "connected" | "not_authorized" | "unknown";
}

export interface FbEmbeddedSignupExtras {
  feature?: "whatsapp_embedded_signup" | string;
  sessionInfoVersion?: string | number;
  setup?: {
    business?: {
      name?: string;
      email?: string;
      phone?: {
        code?: string;
        number?: string;
      };
      website?: string;
      address?: {
        streetAddress1?: string;
        streetAddress2?: string;
        city?: string;
        state?: string;
        zipPostal?: string;
        country?: string;
      };
      timezone?: string;
    };
    phone?: {
      displayName?: string;
      category?: string;
      description?: string;
    };
    solution?: string;
    [key: string]: unknown;
  };
  repeat?: boolean;
  [key: string]: unknown;
}

export interface FbLoginOptions {
  config_id?: string;
  response_type?: string;
  override_default_response_type?: boolean;
  scope?: string;
  return_scopes?: boolean;
  auth_type?: string;
  extras?: FbEmbeddedSignupExtras;
}

export interface FacebookSDK {
  init: (params: FbInitParams) => void;
  AppEvents: {
    logPageView: () => void;
    logEvent: (
      eventName: string,
      valueToSum?: number,
      parameters?: Record<string, unknown>
    ) => void;
  };
  getLoginStatus: (
    callback: (response: FbLoginResponse) => void,
    roundtrip?: boolean
  ) => void;
  login: (
    callback: (response: FbLoginResponse) => void,
    options?: FbLoginOptions
  ) => void;
  logout: (callback?: (response: unknown) => void) => void;
}

declare global {
  interface Window {
    FB?: FacebookSDK;
    fbAsyncInit?: () => void;
  }
}
