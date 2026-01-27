

## Plan: Preserve QR Code Destination Across Sign-In

### Problem
When a user scans a QR code while not signed in, they are prompted to sign in. After successfully signing in, they are redirected to the dashboard instead of being taken back to the scanned QR code action. This forces users to re-scan the QR code.

### Solution
Store the QR code URL in localStorage before redirecting to auth, then check for it after successful sign-in and redirect back to the original destination.

---

### Part 1: Store Destination Before Auth Redirect

**File: `src/pages/ScanHandler.tsx`**

When the user is not authenticated, store the current QR code path before showing the sign-in prompt.

| Change | Reason |
|--------|--------|
| Save QR path to localStorage on auth redirect | Preserve the intended destination across the auth flow |
| Update the "Sign In" button to store before navigating | Ensure the path is saved when user clicks sign in |

```typescript
// In the error state where !user
const handleSignInRedirect = () => {
  // Store the current scan URL so we can return after auth
  localStorage.setItem('birdbrain_return_to', `/scan/${codeData}`);
  navigate('/auth');
};

// Update button
<Button onClick={handleSignInRedirect}>Sign In</Button>
```

---

### Part 2: Check for Return URL After Auth

**File: `src/pages/Auth.tsx`**

After successful authentication, check if there's a stored return URL and redirect there instead of the dashboard.

| Change | Reason |
|--------|--------|
| Check localStorage for `birdbrain_return_to` after login | Redirect to the stored QR scan URL if present |
| Clear the stored URL after using it | Prevent stale redirects on future logins |

```typescript
// In useEffect that handles post-auth redirect
useEffect(() => {
  if (user && !isResetMode) {
    // Check for stored return URL (e.g., from QR scan)
    const returnTo = localStorage.getItem('birdbrain_return_to');
    if (returnTo) {
      localStorage.removeItem('birdbrain_return_to');
      navigate(returnTo);
    } else {
      navigate('/dashboard');
    }
  }
}, [user, navigate, isResetMode]);
```

---

### Part 3: Handle Google OAuth Redirect

**File: `src/hooks/useAuth.tsx`**

For Google OAuth, the redirect happens externally. We need to ensure the return URL is checked after the OAuth callback.

| Change | Reason |
|--------|--------|
| No change needed in hook | The Auth.tsx useEffect will handle this after Google OAuth completes |

The existing flow works because:
1. User clicks "Sign In" → localStorage stores return URL
2. User chooses Google OAuth → redirects to Google
3. Google redirects back to origin → Auth.tsx loads
4. Auth.tsx useEffect detects user → checks localStorage → redirects to QR scan URL

---

### Files Summary

| File | Change |
|------|--------|
| `src/pages/ScanHandler.tsx` | Store QR path in localStorage before auth redirect |
| `src/pages/Auth.tsx` | Check for and use stored return URL after authentication |

---

### User Flow After Fix

1. User scans QR code at `/scan/abc123`
2. Not signed in → sees "Please sign in" with button
3. Clicks "Sign In" → stores `/scan/abc123` in localStorage
4. Completes sign-in (email/password or Google)
5. Auth.tsx detects user, finds stored return URL
6. Automatically redirects to `/scan/abc123`
7. QR code processing continues seamlessly

---

### Edge Cases Handled

- **Google OAuth**: Works because localStorage persists across the OAuth redirect flow
- **Stale return URLs**: Cleared after use to prevent unexpected redirects on future logins
- **No return URL**: Falls back to normal dashboard redirect
- **Password reset mode**: Excluded from this logic (already handled separately)

