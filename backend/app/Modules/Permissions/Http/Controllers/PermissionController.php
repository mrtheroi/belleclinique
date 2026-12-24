<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Controllers;

use App\Modules\Permissions\Http\Resources\PermissionModuleResource;
use App\Modules\Permissions\Services\PermissionCatalog;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class PermissionController
{
    public function __construct(private readonly PermissionCatalog $catalog) {}

    public function index(): AnonymousResourceCollection
    {
        return PermissionModuleResource::collection($this->catalog->modules());
    }
}
