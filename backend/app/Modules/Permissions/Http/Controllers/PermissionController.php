<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Controllers;

use App\Modules\Permissions\Services\PermissionCatalog;
use Illuminate\Http\JsonResponse;

final class PermissionController
{
    public function __construct(private readonly PermissionCatalog $catalog) {}

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->catalog->modules()]);
    }
}
