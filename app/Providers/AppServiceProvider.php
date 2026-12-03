<?php

namespace App\Providers;

use App\Contracts\ManifestSource;
use App\Enums\UserRole;
use App\ManifestSources\FixtureManifestSource;
use App\Models\User;
use App\Support\Unload\HoldingDueDate;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(ManifestSource::class, FixtureManifestSource::class);

        $this->app->bind(HoldingDueDate::class, fn (): HoldingDueDate => new HoldingDueDate(
            (string) config('freight.timezone'),
            (int) config('freight.day_ends_at_hour'),
            array_values((array) config('freight.public_holidays')),
        ));
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (app()->environment('production')) {
            URL::forceScheme('https');
        }
        $this->configureDefaults();

        // Not tied to any one model, unlike everything else in app/Policies.
        Gate::define('viewOperationsBoard', fn (User $user): bool => in_array(
            $user->role,
            UserRole::trailerAlertRoles(),
            true,
        ));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(
            fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
