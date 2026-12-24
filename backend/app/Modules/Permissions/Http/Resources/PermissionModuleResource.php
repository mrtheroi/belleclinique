<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Resources;

use App\Http\JsonApi\Resource;
use Illuminate\Http\Request;

/**
 * A module of the permission catalog; its id is the module key, such as "clients".
 */
final class PermissionModuleResource extends Resource
{
    /**
     * @param  array{module: string, label: string, description: string, actions: list<string>}  $module
     */
    public function __construct(private readonly array $module)
    {
        parent::__construct($module);
    }

    #[\Override]
    public function toId(Request $request): string
    {
        return $this->module['module'];
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'permission-modules';
    }

    /**
     * @return array{label: string, description: string, actions: list<string>}
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'label' => $this->module['label'],
            'description' => $this->module['description'],
            'actions' => $this->module['actions'],
        ];
    }
}
