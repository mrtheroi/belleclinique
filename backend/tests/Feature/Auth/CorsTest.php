<?php

beforeEach(function (): void {
    $this->frontend = rtrim(config()->string('clinic.frontend_url'), '/');
});

it('lets the frontend call the API with its session cookie', function (): void {
    $this->withHeaders(['Origin' => $this->frontend, 'Access-Control-Request-Method' => 'POST'])
        ->options('/api/login')
        ->assertHeader('Access-Control-Allow-Origin', $this->frontend)
        ->assertHeader('Access-Control-Allow-Credentials', 'true');
});

it('lets the frontend ask for the CSRF cookie', function (): void {
    $this->withHeaders(['Origin' => $this->frontend])
        ->get('/sanctum/csrf-cookie')
        ->assertHeader('Access-Control-Allow-Origin', $this->frontend)
        ->assertHeader('Access-Control-Allow-Credentials', 'true');
});

it('does not open the API to any other site', function (): void {
    $response = $this->withHeaders(['Origin' => 'https://evil.example.test', 'Access-Control-Request-Method' => 'POST'])
        ->options('/api/login');

    expect($response->headers->get('Access-Control-Allow-Origin'))->not->toBe('https://evil.example.test');
});
