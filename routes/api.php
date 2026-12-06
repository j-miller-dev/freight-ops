<?php

use App\Http\Controllers\Api\StorePhotoDropController;
use App\Http\Middleware\AuthenticatePhotoDrop;
use Illuminate\Support\Facades\Route;

// A depot computer's photo helper sends camera photos here. No sign-in: it
// carries a key made with `php artisan photo-drop:key`.
Route::post('photo-drop', StorePhotoDropController::class)
    ->middleware([AuthenticatePhotoDrop::class, 'throttle:600,1'])
    ->name('api.photo-drop');
