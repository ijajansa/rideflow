<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="theme-color" content="#00285E">
        <meta name="description" content="RideFlow Rentals — rent bikes by the hour, day or week from trusted local stores across India. Scooters, commuters, sports, cruisers and electric rides with transparent pricing and refundable deposits.">
        <meta name="keywords" content="bike rental India, rent a bike Pune, bike on rent Bengaluru, bike rental Hyderabad, scooter rental, Royal Enfield rental">
        <meta property="og:type" content="website">
        <meta property="og:title" content="RideFlow Rentals — Bikes on rent, by the hour">
        <meta property="og:description" content="Hourly, daily and weekly bike rentals from verified local stores. Best-price billing, refundable deposit, doorstep delivery.">
        <meta name="twitter:card" content="summary_large_image">
        <meta property="og:image" content="{{ url('/images/bikes/cruiser.jpg') }}">
        <meta property="og:url" content="{{ url()->current() }}">
        <meta property="og:site_name" content="RideFlow Rentals">
        <meta name="robots" content="index,follow">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/icons/icon-192.png">
        <link rel="manifest" href="/manifest.webmanifest">
        <title inertia>{{ config('app.name', 'RideFlow Rentals') }}</title>
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700,800" rel="stylesheet" />
        @routes
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
