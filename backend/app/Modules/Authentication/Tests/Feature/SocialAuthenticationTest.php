<?php

namespace App\Modules\Authentication\Tests\Feature;

use App\Modules\Authentication\Models\AuthHandoff;
use App\Modules\Authentication\Models\SocialAccount;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialUser;
use Mockery;

class SocialAuthenticationTest extends Tv1TestCase
{
    public function test_postgres_pooler_mode_keeps_bound_values_and_repeated_transaction_queries_working(): void
    {
        $connection = \Illuminate\Support\Facades\DB::connection();
        $this->assertTrue((bool) $connection->getPdo()->getAttribute(\PDO::ATTR_EMULATE_PREPARES));
        $connection->transaction(function () use ($connection) {
            foreach (["O'Reilly", "value'); SELECT 1; --", 'plain-value'] as $value) {
                $row = $connection->selectOne('select cast(? as text) as bound_value', [$value]);
                $this->assertSame($value, $row->bound_value);
            }
        });
    }

    public function test_facebook_requests_only_fields_used_by_customer_login(): void
    {
        config(['services.facebook.client_id' => 'test-client', 'services.facebook.client_secret' => 'test-secret', 'services.facebook.redirect' => 'https://shop.example/api/v1/auth/facebook/callback']);
        $identity = (new SocialUser)->map(['id' => 'facebook-test-123', 'name' => 'Customer', 'email' => 'facebook@example.test']);
        $driver = Mockery::mock();
        $driver->shouldReceive('fields')->once()->with(['id', 'name', 'email', 'picture'])->andReturnSelf();
        $driver->shouldReceive('user')->once()->andReturn($identity);
        Socialite::shouldReceive('driver')->with('facebook')->once()->andReturn($driver);
        $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
            ->get('/api/v1/auth/facebook/callback')->assertRedirectContains('/auth/callback#code=');
        $user = User::where('email', 'facebook@example.test')->firstOrFail();
        $this->assertSame(['CUSTOMER'], $user->roleNames());
        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider' => 'facebook']);
    }

    public function test_facebook_exchange_keeps_diagnostic_codes_and_raw_messages_private(): void
    {
        config(['services.facebook.client_id' => 'test-client', 'services.facebook.client_secret' => 'test-secret',
            'services.facebook.redirect' => 'https://shop.example/api/v1/auth/facebook/callback']);
        foreach (['Missing authorization code PRIVATE_CODE' => 'MISSING-CODE',
            'Error validating client secret PRIVATE_SECRET' => 'APP-SECRET',
            'redirect_uri is not identical PRIVATE_URL' => 'REDIRECT-URI'] as $message => $reason) {
            $error = new \GuzzleHttp\Exception\ClientException('PRIVATE_EXCEPTION',
                new \GuzzleHttp\Psr7\Request('POST', 'https://graph.facebook.com/v23.0/oauth/access_token'),
                new \GuzzleHttp\Psr7\Response(400, [], json_encode(['error' => ['code' => 1, 'message' => $message]])));
            $driver = Mockery::mock();
            $driver->shouldReceive('fields')->with(['id', 'name', 'email', 'picture'])->once()->andReturnSelf();
            $driver->shouldReceive('user')->once()->andThrow($error);
            Socialite::shouldReceive('driver')->with('facebook')->once()->andReturn($driver);
            $location = $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
                ->get('/api/v1/auth/facebook/callback')->headers->get('Location');
            $this->assertStringNotContainsString('support=', $location);
            $this->assertStringNotContainsString($reason, $location);
            $this->assertStringNotContainsString('PRIVATE_', $location);
        }
        $this->assertSame(0, AuthHandoff::count());
    }

    public function test_real_facebook_driver_posts_authorization_code_in_form_body(): void
    {
        $history = [];
        $stack = \GuzzleHttp\HandlerStack::create(new \GuzzleHttp\Handler\MockHandler([
            new \GuzzleHttp\Psr7\Response(200, [], json_encode(['access_token' => 'test-only-token', 'expires_in' => 3600])),
        ]));
        $stack->push(\GuzzleHttp\Middleware::history($history));
        $provider = new \Laravel\Socialite\Two\FacebookProvider(request(), 'test-client', 'test-secret',
            'https://shop.example/api/v1/auth/facebook/callback');
        $provider->setHttpClient(new \GuzzleHttp\Client(['handler' => $stack]));
        $result = $provider->getAccessTokenResponse('test-code+with/special=characters');
        $this->assertSame('test-only-token', $result['access_token']);
        $request = $history[0]['request'];
        $this->assertSame('POST', $request->getMethod());
        parse_str((string) $request->getBody(), $form);
        $this->assertSame('test-code+with/special=characters', $form['code']);
        $this->assertSame('test-secret', $form['client_secret']);
        $this->assertSame('https://shop.example/api/v1/auth/facebook/callback', $form['redirect_uri']);
    }

    public function test_database_and_provider_failures_keep_diagnostics_out_of_redirects(): void
    {
        $this->provider();
        $pdo = new class extends \PDOException {
            public function __construct() { $this->code = '42P01'; }
        };
        $databaseError = new \Illuminate\Database\QueryException('pgsql', 'PRIVATE_SQL_TEXT', [], $pdo);
        $httpError = new \GuzzleHttp\Exception\ClientException(
            'PRIVATE_TOKEN', new \GuzzleHttp\Psr7\Request('POST', 'https://provider.example/token'),
            new \GuzzleHttp\Psr7\Response(400, [], json_encode(['error' => ['code' => 190, 'message' => 'PRIVATE_TOKEN']])),
        );
        $driver = Mockery::mock();
        $driver->shouldReceive('user')->twice()->andThrowExceptions([$databaseError, $httpError]);
        Socialite::shouldReceive('driver')->with('google')->twice()->andReturn($driver);
        foreach (['DB-42P01', 'HTTP-400-TOKEN-CODE-190'] as $code) {
            $location = $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
                ->get('/api/v1/auth/google/callback')->headers->get('Location');
            $this->assertStringNotContainsString('support=', $location);
            $this->assertStringNotContainsString($code, $location);
            $this->assertStringNotContainsString('PRIVATE_', $location);
        }
    }

    public function test_missing_provider_email_explains_failure_without_creating_an_account(): void
    {
        $this->provider();
        $this->identity('');
        $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
            ->get('/api/v1/auth/google/callback')->assertRedirectContains('error=social_email_required');
        $this->assertSame(0, User::count());
    }

    public function test_provider_exchange_error_is_logged_without_secret_exception_details(): void
    {
        $this->provider();
        $driver = Mockery::mock();
        $driver->shouldReceive('user')->once()->andThrow(new \GuzzleHttp\Exception\ConnectException(
            'DO_NOT_LOG_PROVIDER_SECRET', new \GuzzleHttp\Psr7\Request('POST', 'https://provider.example/token'),
        ));
        Socialite::shouldReceive('driver')->with('google')->once()->andReturn($driver);
        $logger = Mockery::mock(\Psr\Log\LoggerInterface::class);
        \Illuminate\Support\Facades\Log::shouldReceive('channel')->with('stderr')->once()->andReturn($logger);
        $logger->shouldReceive('error')->once()->withArgs(fn ($message, $context) =>
            $context['reason'] === 'social_provider_failed'
            && $context['stage'] === 'provider'
            && ! str_contains(json_encode([$message, $context]), 'DO_NOT_LOG_PROVIDER_SECRET')
        );
        $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
            ->get('/api/v1/auth/google/callback')->assertRedirectContains('error=social_provider_failed');
        $this->assertSame(0, AuthHandoff::count());
    }

    public function test_provider_readiness_reports_cookie_encryption_without_exposing_keys(): void
    {
        $this->provider();
        $this->getJson('/api/v1/auth/providers')->assertOk()
            ->assertJsonPath('meta.session_encryption_ready', true);
        config(['app.key' => 'invalid-key-for-readiness-test']);
        app()->forgetInstance('encrypter');
        $response = $this->getJson('/api/v1/auth/providers')->assertOk()
            ->assertJsonPath('meta.session_encryption_ready', false);
        $this->assertStringNotContainsString('invalid-key-for-readiness-test', $response->getContent());
        $this->assertStringNotContainsString('test-secret', $response->getContent());
    }

    private function provider(): void
    {
        config(['services.google.client_id' => 'test-client', 'services.google.client_secret' => 'test-secret', 'services.google.redirect' => 'http://localhost/api/v1/auth/google/callback']);
    }

    private function identity(string $email): void
    {
        $identity = (new SocialUser)->setRaw(['email_verified' => true])->map(['id' => 'provider-123', 'email' => $email, 'name' => 'Social Person']);
        $provider = Mockery::mock();
        $provider->shouldReceive('user')->once()->andReturn($identity);
        Socialite::shouldReceive('driver')->with('google')->once()->andReturn($provider);
    }

    public function test_missing_configuration_and_invalid_oauth_state_fail_safely(): void
    {
        config(['services.google.client_id' => null]);
        $this->get('/api/v1/auth/google/redirect')->assertRedirectContains('error=social_unavailable');
        $this->provider();
        $this->get('/api/v1/auth/google/callback?code=invalid&state=invalid')->assertRedirectContains('error=social_session_expired');
        $this->assertSame(0, User::count());
    }

    public function test_provider_email_does_not_silently_link_existing_admin(): void
    {
        $admin = $this->person('ADMIN');
        $this->provider();
        $this->identity($admin->email);
        $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])->get('/api/v1/auth/google/callback')->assertRedirectContains('error=social_link_required');
        $this->assertSame(0, SocialAccount::count());
        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_new_social_user_gets_only_customer_role_and_single_use_exchange_code(): void
    {
        $this->provider();
        $this->identity('social@example.test');
        $response = $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])->get('/api/v1/auth/google/callback')->assertRedirect();
        $location = $response->headers->get('Location');
        $this->assertStringContainsString('/auth/callback#code=', $location);
        $this->assertStringNotContainsString('token=', $location);
        parse_str(parse_url($location, PHP_URL_FRAGMENT), $fragment);
        $code = $fragment['code'];
        $this->api('POST', '/auth/social/exchange', ['code' => $code])->assertOk()->assertJsonPath('data.user.roles.0', 'CUSTOMER');
        $this->api('POST', '/auth/social/exchange', ['code' => $code])->assertUnprocessable();
    }

    public function test_deleted_linked_google_user_is_unavailable_without_restoring_or_issuing_ticket(): void
    {
        $user = $this->person();
        SocialAccount::create(['user_id' => $user->id, 'provider' => 'google',
            'provider_user_id' => 'provider-123', 'provider_email' => $user->email]);
        $user->delete();
        $this->provider();
        $this->identity($user->email);
        $this->withSession(['auth_client_state' => 'browser-state-for-test-123'])
            ->get('/api/v1/auth/google/callback')->assertRedirectContains('error=social_account_unavailable');
        $this->assertSoftDeleted('users', ['id' => $user->id]);
        $this->assertSame(0, AuthHandoff::count());
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_expired_social_ticket_and_locked_user_cannot_exchange(): void
    {
        $user = $this->person();
        $code = str_repeat('a', 64);
        $ticket = AuthHandoff::create(['token_hash' => hash('sha256', $code), 'kind' => 'login', 'user_id' => $user->id, 'expires_at' => now()->subMinute()]);
        $this->api('POST', '/auth/social/exchange', ['code' => $code])->assertUnprocessable();
        $ticket->update(['expires_at' => now()->addMinute()]);
        $user->update(['status' => 'locked']);
        $this->api('POST', '/auth/social/exchange', ['code' => $code])->assertForbidden();
    }

    public function test_linking_requires_an_authenticated_single_use_ticket(): void
    {
        $this->provider();
        $user = $this->person('ADMIN');
        $this->api('POST', '/auth/social/google/link')->assertUnauthorized();
        $url = $this->api('POST', '/auth/social/google/link', [], $this->token($user))->assertOk()->json('data.url');
        $this->get($url)->assertRedirectContains('accounts.google.com');
        $this->get($url)->assertUnprocessable();
        $this->identity($user->email);
        $this->withSession(['auth_link_user' => $user->id])->get('/api/v1/auth/google/callback')->assertRedirectContains('/account?linked=1');
        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider' => 'google']);
        $this->assertSame(['ADMIN'], $user->fresh()->roleNames());
    }

    public function test_a_callback_without_a_browser_login_attempt_cannot_issue_a_ticket(): void
    {
        $this->provider();
        $this->identity('unstarted@example.test');
        $this->get('/api/v1/auth/google/callback')->assertRedirectContains('error=social_session_expired');
        $this->assertSame(0, User::count());
        $this->assertSame(0, AuthHandoff::count());
    }
}
