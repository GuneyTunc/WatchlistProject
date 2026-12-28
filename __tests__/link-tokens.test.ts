import { parseAuthLink } from '@/features/auth/linkTokens';

describe('parseAuthLink', () => {
  it('reads the session and type from an email-link redirect', () => {
    const url = 'exp://192.168.1.5:8081/--/new-password#access_token=a.b.c&expires_in=3600&refresh_token=r%2B1&token_type=bearer&type=recovery';
    expect(parseAuthLink(url)).toEqual({ tokens: { access_token: 'a.b.c', refresh_token: 'r+1' }, type: 'recovery', error: null });
  });

  it('reports an expired link', () => {
    const url = 'watchlist://new-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
    expect(parseAuthLink(url)).toEqual({ tokens: null, type: null, error: 'Email link is invalid or has expired' });
  });

  it('ignores plain app links', () => {
    expect(parseAuthLink('watchlist://')).toBeNull();
    expect(parseAuthLink('watchlist://list/1#top')).toBeNull();
  });
});
