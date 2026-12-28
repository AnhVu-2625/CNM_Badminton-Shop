<?php

namespace App\Modules\Email\Tests\Feature;

use App\Modules\Email\Jobs\DeliverEmail;
use App\Modules\Email\Models\EmailDelivery;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use App\Modules\Email\Services\EmailService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class EmailCommitTest extends TestCase
{
    use DatabaseMigrations;

    public function test_email_dispatch_waits_for_commit_and_rollback_discards_the_event(): void
    {
        Queue::fake();
        $service = app(EmailService::class);
        DB::beginTransaction();
        $service->schedule('committed', 'test', 'person@example.test', ['name' => 'Test']);
        Queue::assertNothingPushed();
        DB::commit();
        Queue::assertPushed(DeliverEmail::class, 1);
        DB::beginTransaction();
        $service->schedule('rolled-back', 'test', 'person@example.test', ['name' => 'Test']);
        DB::rollBack();
        $this->assertDatabaseMissing('email_deliveries', ['event_key' => 'rolled-back']);
        Queue::assertPushed(DeliverEmail::class, 1);
    }

    public function test_failed_welcome_delivery_does_not_roll_back_verified_registration(): void
    {
        $queue = Queue::getFacadeRoot();
        Queue::fake();
        $email = 'welcome-failure@example.test';
        $start = $this->postJson('/api/v1/auth/register', ['name' => 'Welcome test', 'email' => $email,
            'password' => 'Password@123', 'password_confirmation' => 'Password@123'])->assertAccepted();
        $otp = EmailDelivery::where('kind', 'registration_otp')->firstOrFail()->payload['otp'];
        Queue::swap($queue);
        Mail::shouldReceive('to')->once()->andThrow(new RuntimeException('provider-private-trace'));
        $this->postJson('/api/v1/auth/register/verify-otp', ['email' => $email, 'challenge' => $start->json('data.challenge'), 'otp' => $otp])->assertCreated();
        $this->assertDatabaseHas('users', ['email' => $email]);
        $this->assertDatabaseHas('email_deliveries', ['kind' => 'welcome', 'status' => 'failed', 'attempts' => 1, 'error_code' => 'retries_exhausted']);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertStringNotContainsString('provider-private-trace', EmailDelivery::where('kind', 'welcome')->firstOrFail()->toJson());
    }

}
