import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { postLoginPath } from '../auth/access-policy';
import { AuthStore } from '../auth/auth.store';

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await auth.whenReady();
  return auth.isAuthenticated() ? router.parseUrl(postLoginPath(auth.user())) : true;
};
