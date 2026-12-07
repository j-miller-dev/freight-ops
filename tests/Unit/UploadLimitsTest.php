<?php

/**
 * A phone photo is several megabytes. If the server's upload limits drift below
 * what the app promises, uploads fail with a vague "failed to upload".
 */
it('lets the server take every photo the app accepts', function () {
    $ini = parse_ini_file(dirname(__DIR__, 2).'/php-conf/uploads.ini');
    $bytes = fn (string $size): int => (int) $size * match (strtoupper(substr($size, -1))) {
        'G' => 1024 ** 3,
        'M' => 1024 ** 2,
        'K' => 1024,
        default => 1,
    };
    $appMax = 15360 * 1024; // the 'max:15360' (KB) rule on the photo uploads

    expect($bytes($ini['upload_max_filesize']))->toBeGreaterThanOrEqual($appMax)
        ->and($bytes($ini['post_max_size']))->toBeGreaterThan($bytes($ini['upload_max_filesize']));
});

it('starts the live server with those limits', function () {
    expect(file_get_contents(dirname(__DIR__, 2).'/nixpacks.toml'))->toContain('PHP_INI_SCAN_DIR');
});
