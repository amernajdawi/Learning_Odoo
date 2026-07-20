/** Types kept for AuthContext stubs (single-tenant: no login API). */

export type GenderOption = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say' | 'other';

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: GenderOption;
}

export interface SubscriptionInfo {
  plan_type: string;
  status: string;
  current_period_end?: string | null;
  cancel_at_period_end: boolean;
  monthly_generations?: number | null;
  remaining_generations?: number | null;
  monthly_limit?: number | null;
}

export interface User {
  id: string;
  email: string;
  is_active: boolean;
  first_name?: string | null;
  last_name?: string | null;
  birth_date?: string | null;
  gender?: GenderOption | null;
  free_tokens?: number | null;
  account_type?: string | null;
  subscription?: SubscriptionInfo | null;
}

export type UpdateProfileRequest = Partial<Pick<User, 'first_name' | 'last_name' | 'birth_date' | 'gender'>>;
