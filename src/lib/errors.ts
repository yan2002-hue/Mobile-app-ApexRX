import type { StringKey } from '@/i18n/strings';

import { ApiError } from './api';

/** A message for the person, in their language when we know the case. */
export function errorMessage(error: unknown, t: (key: StringKey) => string): string {
  if (error instanceof ApiError) {
    if (error.isNetwork) return t('err_network');
    if (error.status === 401) return t('err_session');
    if (error.status === 429) return t('err_too_many');
    if (error.code === 'wrong_account_type') return t('err_wrong_account');
    if (error.status >= 500) return t('err_generic');
    // The backend's own message (English) is precise; better than a generic one.
    return error.message;
  }
  return t('err_generic');
}
